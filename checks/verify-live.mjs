// Site's own real-use test for AI Detector: runs the score check with the platform's real
// fixture first, then drives every control on every page that carries the tool, the contact
// form, the desktop first screen and the phone width.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const url = process.env.SHIPSITE_URL;
const browserName = process.env.SHIPSITE_BROWSER || "chromium";
if (!url) { console.error("SHIPSITE_URL missing"); process.exit(1); }

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
const realInput = [];
let allOk = true;
const note = (name, ok, detail) => { controls.push({ name, ok, detail }); if (!ok) allOk = false; };

function watch(page) {
  const origin = new URL(url).origin;
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() !== "error") return;
    if (t.includes("[Report Only]") || t.includes("report-only mode")) return;
    consoleErrors.push(t.slice(0, 160));
  });
  // A navigation cancels the router's own prefetches (HEAD /, __next._tree.txt): aborted, not failed.
  const aborted = (r) => /abort|cancel/i.test(r.failure()?.errorText || "");
  page.on("requestfailed", (r) => { const u = new URL(r.url()); if (u.origin === origin && !aborted(r)) failedRequests.push(`${r.method()} ${u.pathname} (${r.failure()?.errorText})`); });
  page.on("response", (r) => { if (r.status() >= 400) { const u = new URL(r.url()); if (u.origin === origin) failedRequests.push(`${r.status()} ${u.pathname}`); } });
}

async function noOverflow(page, label) {
  const w = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, v: window.innerWidth }));
  if (w.s > w.v) overflow.push(`${label} ${w.s}>${w.v}`);
}

const DRAFT = "Deadline pressure changes how students plan their week. Some start early and finish with time to spare, while others wait until the last night and then write everything in one sitting. I have done both, and the second way always costs me a night of sleep and a worse grade than the first. In addition, it is important to note that effective time management plays a crucial role in academic success. Furthermore, students who utilise planning tools demonstrate improved outcomes. Moreover, the implementation of structured schedules facilitates enhanced productivity. going back is hard." +
  "\n\nMy roommate studies differently. She writes one paragraph a day and reads each one aloud before moving on, which sounds slow until final week arrives and she is sleeping while I am typing." +
  "\n\nWhat finally changed my habit was a checklist on the wall: outline Monday, draft Wednesday, revise Friday. It is not a thrilling system, but it turned panic into a schedule I can actually keep.";

async function readResult(page) {
  return page.evaluate(() => {
    const r = document.querySelector("[data-tool-result]");
    const out = document.querySelector("[data-tool-output]");
    const s = document.querySelector("[data-capability]");
    return {
      json: r ? r.textContent : null,
      text: out ? out.innerText : null,
      state: s?.getAttribute("data-state"),
      fallback: !!document.querySelector(".score-fallback"),
      dial: document.querySelector(".pen-dial-number")?.textContent || "",
      error: document.querySelector(".score-error")?.textContent || "",
    };
  });
}

async function waitResult(page, ms) {
  const start = Date.now();
  await page.waitForFunction(() => {
    const s = document.querySelector("[data-capability]");
    return s && ["success", "error"].includes(s.getAttribute("data-state"));
  }, null, { timeout: ms, polling: 500 });
  return (Date.now() - start) / 1000;
}

const setDraft = (page, text) => page.fill("#score-text", text);

async function openReportDownload(ctx, page, name) {
  const [dl] = await Promise.all([ctx.waitForEvent("download", { timeout: 20000 }), page.click("[data-shipsite-export]")]).catch(() => [null]);
  if (!dl) { downloads.push({ name, ok: false, type: "", bytes: 0 }); return false; }
  const body = fs.readFileSync(await dl.path(), "utf8");
  const ok = body.length > 40 && /^[A-Za-z]/.test(body) && /Risk/.test(body) && /estimated/i.test(body);
  downloads.push({ name: (name || dl.suggestedFilename()).replace(/[^a-z0-9.-]/gi, "_").slice(0, 40), ok, type: "text/plain", bytes: body.length });
  return ok;
}

async function runTool(page, ctx, label, phone) {
  await page.goto(url + "/", { waitUntil: "load" });
  await noOverflow(page, `${label} home`);

  // Empty input: the start button answers with the error state beside the field.
  await setDraft(page, "");
  await page.click("[data-tool-start]");
  await page.waitForTimeout(300);
  let r = await readResult(page);
  note(`${label} empty → error`, r.state === "error" && /Paste your draft first/.test(r.error || ""), `state ${r.state}`);

  // Short text: the result shows the 40-word note and low confidence.
  await setDraft(page, "I wrote this the night before and it is far too short to judge.");
  await page.click("[data-tool-start]");
  let sec = await waitResult(page, 8 * 60 * 1000);
  r = await readResult(page);
  note(`${label} short text`, r.state === "success" && /40 words/.test(r.text || "") && /low confidence/.test(r.text || "") && !r.fallback, `${sec}s, "${(r.text || "").slice(0, 50).replace(/\n/g, " ")}"`);

  // A full draft with both hands: the dial, the verdict and the paragraph risks.
  await setDraft(page, DRAFT);
  await page.click("[data-tool-start]");
  sec = await waitResult(page, 8 * 60 * 1000);
  r = await readResult(page);
  let parsed = null;
  try { parsed = JSON.parse(r.json || "null"); } catch {}
  note(`${label} draft run`, r.state === "success" && !!parsed && typeof parsed.score === "number" && parsed.paragraphs >= 2 && /\d+%/.test(r.dial) && /Risk/.test(r.text || ""), `${sec}s, dial ${r.dial}, ${r.json}`);
  note(`${label} not an official Turnitin score`, /not an official Turnitin score/.test(r.text || ""), "label under the score");
  note(`${label} real model path (no fallback line)`, !r.fallback, r.fallback ? "fallback note shown" : "model path");
  const paras = await page.locator(".score-para").count();
  note(`${label} paragraph risks shown`, paras >= 2, `${paras} paragraphs`);

  // The sample control fills the field with a real, copyright-free story.
  await page.locator(".score-link").click();
  await page.waitForTimeout(200);
  await page.locator("[data-shipsite-example]").click();
  await page.waitForTimeout(200);
  const sampleWords = await page.evaluate(() => (document.querySelector("#score-text")?.value || "").split(/\s+/).filter(Boolean).length);
  note(`${label} sample passage`, sampleWords > 300 && (await page.locator("[data-shipsite-example-credit]").count()) > 0, `${sampleWords} words, credit shown`);
  await page.click("[data-tool-start]");
  sec = await waitResult(page, 8 * 60 * 1000);
  r = await readResult(page);
  note(`${label} sample run`, r.state === "success" && !r.fallback, `${sec}s, dial ${r.dial}`);
  if (label === "chromium desktop" || label === "webkit desktop") {
    const f = await page.evaluate(() => { const e = document.querySelector("[data-shipsite-export]"); return e ? Math.round(e.getBoundingClientRect().bottom) : -1; });
    note(`${label} after run: download above fold`, f > 0 && f <= 900, `export button bottom ${f} vs 900`);
  }

  // Download, then copy, then clear.
  if (ctx) { if (!(await openReportDownload(ctx, page, `${label} report`))) allOk = false; }
  // A visitor's page is in front when they press Copy; bring this one forward after the download and let it write the clipboard.
  await page.bringToFront();
  await page.locator(".score-report-row button", { hasText: /Copy/ }).click();
  await page.locator(".score-report-row button", { hasText: /Copied/ }).waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  const copied = await page.locator(".score-report-row button", { hasText: /Copied/ }).count();
  note(`${label} copy report`, copied > 0, copied ? "label switched to Copied" : "label did not switch");

  // Editing the text after a result puts the tool back to ready.
  await setDraft(page, DRAFT + " Edited.");
  r = await readResult(page);
  note(`${label} edit clears old result`, r.state === "idle" && !r.text, `state ${r.state}`);

  await page.locator(".score-link").click();
  await page.waitForTimeout(200);
  note(`${label} clear`, (await page.inputValue("#score-text")) === "", "textarea emptied");
  await noOverflow(page, `${label} home after run`);
}

async function realFile(ctx) {
  const manifest = process.env.SHIPSITE_FIXTURES ? JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8")) : null;
  const a = manifest?.assignments?.find((x) => x.tool === "ai-score-check");
  if (!a) { realInput.push({ tool: "ai-score-check", fixtures: [], ok: false, finished: false, detail: "no fixture manifest" }); allOk = false; return; }
  const fx = manifest.fixtures[a.fixture];
  const file = path.join(process.cwd(), manifest.dir, fx.file);
  const page = await ctx.newPage();
  watch(page);
  await page.goto(url + "/", { waitUntil: "load" });
  const t0 = Date.now();
  await page.setInputFiles('input[data-tool-input="file"]', file);
  await page.waitForFunction(() => (document.querySelector("#score-text")?.value || "").length > 1000, null, { timeout: 30000 }).catch(() => {});
  await page.click("[data-tool-start]");
  let finished = true;
  try {
    await page.waitForFunction(() => { const s = document.querySelector("[data-capability]"); return s && ["success", "error"].includes(s.getAttribute("data-state")); }, null, { timeout: 8 * 60 * 1000, polling: 5000 });
  } catch { finished = false; }
  const sec = Math.round((Date.now() - t0) / 1000);
  const last = await page.evaluate(() => document.querySelector(".score-progress [role=status]")?.textContent || "");
  const r = await readResult(page);
  let parsed = null; try { parsed = JSON.parse(r.json || "null"); } catch {}
  const words = await page.evaluate(() => document.querySelector("#score-text")?.value.split(/\s+/).filter(Boolean).length || 0);
  const ok = finished && r.state === "success" && !!parsed && parsed.paragraphs >= 3 && words > 1500 && !r.fallback;
  realInput.push({ tool: "ai-score-check", fixtures: [a.fixture], ok, finished, seconds: sec, detail: `${words} words, ${parsed ? parsed.paragraphs + " paragraphs, score " + parsed.score + "%" : r.state}${r.fallback ? ", FALLBACK estimate" : ", model path"}${finished ? "" : ", last: " + last}` });
  if (!ok) allOk = false;
  if (!(await openReportDownload(ctx, page, "report-real"))) allOk = false;
  await page.close();
}

async function contact(page, label) {
  await page.goto(url + "/contact/", { waitUntil: "load" });
  await noOverflow(page, `${label} contact`);
  const form = page.locator("form[data-shipsite-contact]");
  if (!(await form.count())) { note(`${label} contact form exists`, false, "missing"); return; }
  await form.locator('textarea[name="message"]').fill("Does the check work on a Google Docs export saved as PDF?");
  await form.locator('input[name="email"]').fill("visitor@example.com");
  await form.locator('button[type="submit"], button:not([type])').first().click();
  await page.waitForFunction(() => (document.querySelector("[data-shipsite-status]")?.textContent || "").trim().length > 0, null, { timeout: 20000 }).catch(() => {});
  const status = await page.locator("[data-shipsite-status]").innerText().catch(() => "");
  note(`${label} contact submit`, /stored|received|sent|thank/i.test(status) && !/error|failed/i.test(status), status.slice(0, 100));
}

const ROUTES = ["/", "/pricing/", "/turnitin-ai-score-explained/", "/about/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"];
async function pages(page, label) {
  for (const p of ROUTES) {
    const res = await page.goto(url + p, { waitUntil: "load" });
    if (!res || res.status() !== 200) { note(`${label} ${p} 200`, false, String(res?.status())); continue; }
    await noOverflow(page, `${label} ${p}`);
    const blank = await page.evaluate(() => document.body.innerText.trim().length < 50);
    if (blank) note(`${label} ${p} not blank`, false, "blank");
  }
}

async function main(browser, label, ctxOpts, phone) {
  const perms = label !== "webkit" ? ["clipboard-read", "clipboard-write"] : [];
  const ctx = perms.length
    ? await browser.newContext({ ...ctxOpts, permissions: perms })
    : await browser.newContext(ctxOpts);
  if (phone) await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const page = await ctx.newPage();
  watch(page);
  await pages(page, label);
  await page.goto(url + "/", { waitUntil: "load" });
  const g = await page.evaluate(() => [...["#score-text", "[data-tool-start]"].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().bottom)), window.innerHeight]);
  note(`${label} first screen: input and start above fold`, g[0] <= g[2] && g[1] <= g[2], `bottoms ${g.join(",")}`);
  await runTool(page, ctx, label, phone);
  await contact(page, label);
  await ctx.close();
}

const engine = browserName === "webkit" ? webkit : chromium;
const browser = await engine.launch();
try {
  if (browserName === "webkit") {
    await main(browser, "webkit", { viewport: { width: 1440, height: 900 }, acceptDownloads: true }, false);
  } else {
    const real = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    await realFile(real);
    await real.close();
    await main(browser, "desktop", { viewport: { width: 1440, height: 900 }, acceptDownloads: true }, false);
    await main(browser, "phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true }, true);
  }
} catch (e) {
  allOk = false;
  controls.push({ name: "run", ok: false, detail: String(e).slice(0, 300) });
}
await browser.close();
console.log("VERIFY_LIVE " + JSON.stringify({ controls, downloads, realInput, overflow, consoleErrors, failedRequests }));
process.exit(allOk && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0 ? 0 : 1);
