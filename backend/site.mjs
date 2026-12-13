// The site's own API: cloud scan, plan status, sign-in, contact and events.

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
const sha256hex = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");

const RATE_LIMITS = { "/api/_site/contact": { windowMs: 600_000, max: 5 }, "/api/scan": { windowMs: 60_000, max: 30 }, "/api/auth/google/start": { windowMs: 60_000, max: 10 } };
const buckets = new Map();
function overRate(key) {
  const now = Date.now();
  const route = key.split("|")[0];
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < RATE_LIMITS[route].windowMs);
  if (hits.length >= RATE_LIMITS[route].max) return true;
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) buckets.clear();
  return false;
}

async function readJson(request) {
  try {
    const raw = await request.text();
    return raw ? JSON.parse(raw) : {};
  } catch { return null; }
}

// ---- sessions ----------------------------------------------------------------
async function session(request, env) {
  const cookie = (request.headers.get("Cookie") ?? "").split(";").map((c) => c.trim()).find((c) => c.startsWith("shipsite_session="))?.slice("shipsite_session=".length);
  if (!cookie || !env.DB) return null;
  const row = await env.DB.prepare("SELECT id, user_sub AS userSub, user_email AS userEmail, expires_at AS expiresAt FROM shipsite_sessions WHERE token_hash = ?").bind(await sha256hex(cookie)).first();
  if (!row) return null;
  if (!(Date.parse(row.expiresAt) > Date.now())) {
    await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id = ?").bind(row.id).run();
    return null;
  }
  return row;
}

// ---- plan and quota ----------------------------------------------------------
const TIER_LIMITS = { free: 0, pro_monthly: 150, pro_yearly: 150 };
async function planFor(accountId, env) {
  if (!accountId || !env.DB) return { tier: "free", limit: 0, remaining: 0 };
  const ent = await env.DB.prepare("SELECT tier, limit_monthly AS limitMonthly, period_end AS periodEnd, pack_credits AS packCredits FROM entitlements WHERE account_id = ?").bind(accountId).first();
  if (!ent) return { tier: "free", limit: 0, remaining: 0 };
  const period = new Date().toISOString().slice(0, 7);
  const used = await env.DB.prepare("SELECT used FROM metering_counts WHERE account_id = ? AND period = ?").bind(accountId, period).first();
  const remaining = Math.max(0, (ent.periodEnd && ent.periodEnd * 1000 > Date.now() ? ent.limitMonthly : 0) + ent.packCredits - (used?.used ?? 0));
  return { tier: ent.tier, limit: ent.limitMonthly, remaining, packCredits: ent.packCredits };
}

// ---- Gemini ------------------------------------------------------------------
const SCAN_PROMPT = `You check whether a text was written by a generative AI model or by a person. Read the text and answer with JSON only, no markdown:
{"score": <integer 0-100, estimated share of the text that reads as AI-written>, "confidence": "low"|"medium"|"high", "paragraphs": [{"excerpt": "<first 8 words of the paragraph>", "score": <integer 0-100>, "reason": "<short plain reason, under 12 words>"}]}
Judge sentence-length uniformity, generic phrasing, hedged or list-like structure and a lack of specific personal detail. Paragraphs: up to 12, the ones with the highest and lowest scores first. "excerpt" must be copied word for word from the text.`;

async function geminiScan(text, env) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-key": env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: SCAN_PROMPT }, { text }] }], generationConfig: { temperature: 0.2, responseMimeType: "application/json" } }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`gemini_${response.status}`);
  const data = await response.json();
  const out = JSON.parse(data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "{}");
  const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const paragraphs = (Array.isArray(out.paragraphs) ? out.paragraphs : []).slice(0, 12).map((p) => ({
    excerpt: String(p?.excerpt ?? "").slice(0, 160),
    score: clamp(p?.score),
    reason: String(p?.reason ?? "").slice(0, 160),
  }));
  return { score: clamp(out.score), confidence: ["low", "medium", "high"].includes(out.confidence) ? out.confidence : "medium", paragraphs };
}

const SIGN_IN_READY = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const wantsHtml = (request) => (request.headers.get("Accept") ?? "").includes("text/html");

// ---- routes ------------------------------------------------------------------
export async function handleApi(request, env, pathname, url) {
  const method = request.method;
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (RATE_LIMITS[pathname] && overRate(`${pathname}|${ip}`)) return json({ error: "rate_limited" }, 429);

  if (method === "POST" && pathname === "/api/scan") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    if (!env.GEMINI_API_KEY) return json({ error: "gemini_not_connected" }, 503);
    const user = await session(request, env);
    if (!user) return json({ error: "auth_required" }, 401);
    const body = await readJson(request);
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) return json({ error: "empty_text" }, 400);
    if (text.length > 120000) return json({ error: "text_too_long", maxLength: 120000 }, 413);
    const plan = await planFor(user.userSub, env);
    if (plan.limit + plan.packCredits <= 0) return json({ error: "no_active_plan" }, 403);
    if (plan.remaining <= 0) return json({ error: "quota_exhausted" }, 429);
    let result;
    try {
      result = await geminiScan(text, env);
    } catch (error) {
      if (String(error?.message).startsWith("gemini_")) {
        const status = Number(String(error.message).split("_")[1]);
        return json({ error: status === 429 ? "gemini_busy" : "gemini_error" }, 503);
      }
      throw error;
    }
    const period = new Date().toISOString().slice(0, 7);
    await env.DB.prepare("INSERT INTO metering_counts (account_id, period, used) VALUES (?, ?, 1) ON CONFLICT (account_id, period) DO UPDATE SET used = used + 1").bind(user.userSub, period).run();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO scan_meta (id, account_id, score, chars) VALUES (?, ?, ?, ?)").bind(`scn_${hex(8)}`, user.userSub, result.score, text.length),
      env.DB.prepare("DELETE FROM scan_meta WHERE created_at < datetime('now', '-7 days')"),
    ]);
    return json({ ...result, remaining: plan.remaining - 1 });
  }

  if (method === "GET" && pathname === "/api/pay/plan") {
    const user = await session(request, env);
    return json({ ...(await planFor(user?.userSub ?? null, env)), requiresBilling: false });
  }

  if (method === "GET" && pathname === "/api/pay/status") {
    const key = String(env.STRIPE_SECRET_KEY ?? "");
    return json({ keysBound: key.startsWith("sk_"), mode: key.startsWith("sk_live_") ? "live" : "test", provider: env.PAYMENT_PROVIDER ?? "stripe", project: env.SHIPSITE_PROJECT_ID ?? null, products: [], publicSalesAllowed: false });
  }

  if (pathname.startsWith("/api/pay/")) {
    // Sales are paused and no payment key is on the Worker: nothing is for sale.
    return json({ error: "payments_not_configured" }, 503);
  }

  if (pathname === "/api/auth/config") {
    return json({ sign_in_ready: SIGN_IN_READY(env), methods: SIGN_IN_READY(env) ? ["google"] : [] });
  }
  if (pathname === "/api/auth/me") {
    const user = await session(request, env);
    if (!user) return json({ signedIn: false }, 401, { "Cache-Control": "no-store" });
    const plan = env.DB ? await planFor(user.userSub, env) : { tier: "free", limit: 0, remaining: 0 };
    return json({ signedIn: true, email: user.userEmail, plan });
  }
  if (pathname === "/api/auth/logout") {
    const user = await session(request, env);
    if (user) await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id = ?").bind(user.id).run();
    return json({ ok: true }, 200, { "Set-Cookie": "shipsite_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }
  if (pathname.startsWith("/api/auth/google/")) {
    if (pathname === "/api/auth/google/start" && SIGN_IN_READY(env) && method === "GET") {
      const state = hex(16);
      const redirect = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      redirect.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${url.origin}/api/auth/google/callback`, response_type: "code", scope: "openid email profile", state, access_type: "online" }).toString();
      return Response.redirect(redirect.toString(), 302);
    }
    if (!SIGN_IN_READY(env) && pathname === "/api/auth/google/start" && method === "GET") {
      // Not connected yet: a browser lands on the page with a plain reason; a script gets the code.
      if (wantsHtml(request)) return Response.redirect(new URL("/?sign_in=google_auth_not_configured", url.origin).toString(), 302);
      return json({ error: "google_auth_not_configured" }, 409);
    }
    return json({ error: "sign_in_not_configured" }, 503);
  }

  if (method === "POST" && pathname === "/api/_site/contact") {
    if (!env.DB) return json({ error: "database_not_configured" }, 503);
    let body;
    if (/multipart\/form-data|application\/x-www-form-urlencoded/i.test(request.headers.get("Content-Type") ?? "")) {
      try { body = Object.fromEntries((await request.formData()).entries()); } catch { body = null; }
    } else body = await readJson(request);
    const clean = (v) => String(typeof v === "string" ? v : "").trim().slice(0, 5000);
    const payload = { name: clean(body?.name), email: clean(body?.email), message: clean(body?.message), ...(body?.topic ? { topic: clean(body.topic) } : {}) };
    if (!payload.message || payload.message.length < 10) return json({ error: "message_required" }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) return json({ error: "email_required" }, 400);
    await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)").bind(`msg_${hex(8)}`, String(body?.path ?? "/contact/").slice(0, 200), JSON.stringify(payload), new Date().toISOString()).run();
    return json({ ok: true });
  }

  if (method === "POST" && pathname === "/api/_site/events") {
    if (!env.DB) return json({ ok: false }, 503);
    const body = await readJson(request);
    const name = String(body?.name ?? "");
    if (["purchase", "refund", "checkout_started", "checkout_completed"].includes(name)) return json({ error: "reserved_name" }, 400);
    if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return json({ error: "bad_name" }, 400);
    const props = body?.props && typeof body.props === "object" ? body.props : {};
    const short = Object.fromEntries(Object.entries(props).slice(0, 12).map(([k, v]) => [String(k).slice(0, 40), typeof v === "object" ? "" : String(v ?? "").slice(0, 120)]));
    await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)").bind(`evt_${hex(8)}`, name, String(body?.path ?? "").slice(0, 200), JSON.stringify(short), new Date().toISOString(), String(body?.sid ?? "").slice(0, 64)).run();
    return json({ ok: true });
  }

  return null;
}
