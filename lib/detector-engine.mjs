// The score model of ai-score-check. Pure JavaScript, shared by the browser tool
// (lib/detector.ts) and the Worker's /api/scan. It is a statistical model of
// 9 signals measured on the text itself; the weights were fitted on paired
// human and model-written passages and the score is an estimate, never a verdict.
// No network, no model download, nothing is stored.

export const ENGINE_VERSION = "lingstat-1.2";

const STOCK = [
  ["in conclusion", 3], ["it is imperative", 3], ["it is important to note", 3], ["delve into", 3], ["in today's", 2.5],
  ["in todays", 2.5], ["landscape", 1.5], ["tapestry", 3], ["testament to", 2.5], ["plays a crucial role", 3],
  ["plays a vital role", 3], ["crucial role", 2], ["pivotal role", 2.5], ["moreover", 2], ["furthermore", 2],
  ["additionally", 2], ["it is worth noting", 3], ["a wide range of", 2], ["diverse range of", 2.5], ["not only", 1.5],
  ["but also", 1.5], ["in the realm of", 3], ["navigate the", 2], ["complexities of", 2.5], ["underscore", 2.5],
  ["underscores", 2.5], ["highlight", 1], ["highlights", 1], ["foster", 1.5], ["fosters", 1.5], ["leverage", 2],
  ["leveraging", 2.5], ["robust", 1.5], ["seamless", 2.5], ["seamlessly", 2.5], ["holistic", 2], ["embark", 2.5],
  ["embarks", 2.5], ["journey", 1], ["unlock", 1.5], ["unlocking", 2.5], ["elevate", 2], ["elevating", 2.5],
  ["in essence", 2.5], ["ultimately", 1.5], ["overall", 1], ["as a result", 1.5], ["consequently", 2],
  ["in summary", 2.5], ["to summarize", 3], ["in summation", 3], ["it should be noted", 3], ["it is essential", 2.5],
  ["when it comes to", 2], ["whether you're a", 2.5], ["whether you are a", 2], ["look no further", 3],
  ["game changer", 2.5], ["game-changer", 2.5], ["at the end of the day", 2], ["in order to", 1.5],
  ["the fact that", 1.5], ["serve as", 1.5], ["serves as", 1.5], ["acts as a", 2], ["a testament", 2.5],
  ["rich history", 2], ["vibrant", 1.5], ["bustling", 1.5], ["myriad", 2.5], ["plethora", 2.5], ["myriad of", 3],
  ["in light of", 2], ["with regard to", 2], ["it is crucial", 2.5], ["ensuring that", 1.5], ["a key role", 2],
  ["ever-evolving", 2.5], ["rapidly evolving", 2.5], ["cutting-edge", 2], ["state-of-the-art", 1.5], ["innovative", 1],
  ["furthermore", 2], ["in addition", 1.5], ["on the other hand", 1.2], ["from personal experience", 2], ["vividly", 2],
  ["intricate", 2], ["intricacies", 2.5], ["realm", 2.5], ["landscape of", 2], ["in this article", 2.5], ["this article", 1.5],
  ["we will explore", 3], ["explore the", 2], ["let's delve", 3], ["let us delve", 3], ["dive into", 2],
];

const OPENERS = /^(moreover|furthermore|additionally|however|therefore|consequently|in conclusion|in summary|in addition|ultimately|nonetheless|thus|hence|firstly|secondly|finally|first|second|next|lastly)\b/i;
const TRANSITION = /\b(on the other hand|as a result|in contrast|by comparison|in other words|for instance|for example|that said|even so|at the same time|similarly|likewise|instead)\b/gi;
const FILLER = /\b(very|really|actually|basically|literally|just|kind of|sort of|stuff|things|a lot|lots of|got|gonna|wanna)\b/gi;
const HEDGE = /\b(might|maybe|perhaps|probably|i think|i feel|i guess|sorta|kinda)\b/gi;
const FIRST_PERSON = /\b(i|me|my|mine|we|our|us)\b/gi;
const PARALLEL = /\b(not (?:just|only|merely|simply)[^.;:!?]{3,60}?,? (?:but|it's|its|it is)[^.;:!?]{3,80})/gi;
const RULE_OF_THREE = /\b[\w'-]+(?:ly)?,? [\w'-]+(?:ly)?,? and [\w'-]+(?:ly)?\b/g;
const EM = /—|–/g;
const SEMI = /;/g;
const COLON = /:/g;

const words = (s) => (s.toLowerCase().match(/[a-z']+/g) || []);
const syl = (w) => { const m = w.toLowerCase().match(/[aeiouy]+/g); return Math.max(1, (m ? m.length : 1) - (/e$/.test(w) && w.length > 2 ? 1 : 0)); };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a) => { const m = mean(a); return a.length > 1 ? Math.sqrt(mean(a.map((x) => (x - m) ** 2))) : 0; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const logistic = (x) => 1 / (1 + Math.exp(-x));

export function splitSentences(text) {
  return text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+(?=["'”’)\s]|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter((s) => words(s).length >= 3) || [];
}

export function splitParagraphs(text) {
  return text.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => words(p).length >= 8);
}

function sentenceFeatures(s) {
  const w = words(s);
  const lower = " " + s.toLowerCase() + " ";
  let stock = 0; const hits = [];
  for (const [phrase, weight] of STOCK) if (lower.includes(phrase)) { stock += weight; hits.push(phrase); }
  const n = w.length;
  const unique = new Set(w.filter((x) => x.length > 3)).size / Math.max(1, w.filter((x) => x.length > 3).length);
  const three = (s.match(RULE_OF_THREE) || []).length;
  const parallel = (s.match(PARALLEL) || []).length;
  return {
    text: s, words: n, stock, hits,
    opener: OPENERS.test(s) ? 1 : 0,
    transitions: (s.match(TRANSITION) || []).length,
    three, parallel,
    filler: (s.match(FILLER) || []).length / Math.max(1, n) * 10,
    hedge: (s.match(HEDGE) || []).length / Math.max(1, n) * 10,
    person: (s.match(FIRST_PERSON) || []).length / Math.max(1, n) * 10,
    richness: unique, em: (s.match(EM) || []).length, semi: (s.match(SEMI) || []).length, colon: (s.match(COLON) || []).length,
    long: n >= 30 ? 1 : 0,
  };
}

/** Score one document. Returns the full result the tool renders. */
export function scoreDocument(input, model) {
  const text = String(input ?? "").replace(/\r/g, "");
  const paragraphs = splitParagraphs(text);
  const units = paragraphs.length ? paragraphs : (text.trim() ? [text.replace(/\s+/g, " ").trim()] : []);
  const allWords = words(text);
  const wordCount = allWords.length;
  const split = splitSentences(text);
  const sentences = (split.length ? split : units).map(sentenceFeatures);
  const n = sentences.length;
  const empty = { version: ENGINE_VERSION, empty: true, wordCount, score: 0, aiShare: 0, humanShare: 0, confidence: "low", signals: [], sentences: [], paragraphs: [], notes: ["too_short"] };
  if (n < 1) return empty;

  const lens = sentences.map((s) => s.words);
  const cv = mean(lens) ? sd(lens) / mean(lens) : 0;
  const per100 = (k) => sentences.reduce((a, s) => a + s[k], 0) / Math.max(1, wordCount) * 100;
  const stockPer100 = per100("stock");
  const openerPct = sentences.filter((s) => s.opener).length / n;
  const threePer100 = per100("three");
  const parallelPer100 = per100("parallel");
  const fillerPer100 = per100("filler");
  const hedgePer100 = per100("hedge");
  const personPer100 = per100("person");
  const richness = mean(sentences.map((s) => s.richness));
  const longPct = sentences.filter((s) => s.long).length / n;
  const dashPer100 = per100("em");
  const semiPer100 = per100("semi");
  const colonPer100 = per100("colon");
  const ttr = new Set(allWords).size / Math.max(1, wordCount);
  const paragraphLens = units.map((u) => words(u).length);
  const paraCv = mean(paragraphLens) ? sd(paragraphLens) / mean(paragraphLens) : 0;

  // Each signal: a standardised feature and its fitted weight (positive pushes toward AI).
  const S = [
    { id: "uniform-length", name: "Steady sentence length", value: round(cv), unit: "cv",
      ai: clamp01((0.62 - cv) / 0.45), detail: cv < 0.45 ? "Sentence lengths barely vary." : "Sentence lengths vary the way handwriting does." },
    { id: "stock-phrasing", name: "Stock phrasing", value: round(stockPer100), unit: "per 100 words",
      ai: clamp01(stockPer100 / 3), detail: stockPer100 >= 1.5 ? "Formulaic phrases a model reaches for." : "Few of the phrases models lean on." },
    { id: "connective-openers", name: "Connective openers", value: Math.round(openerPct * 100), unit: "% of sentences",
      ai: clamp01((openerPct - 0.04) / 0.2), detail: openerPct >= 0.15 ? "Many sentences open with Moreover, Furthermore, Additionally." : "Sentences open on their subject." },
    { id: "rule-of-three", name: "Rule-of-three lists", value: round(threePer100), unit: "per 100 words",
      ai: clamp01(threePer100 / 1.2), detail: threePer100 >= 0.5 ? "Lists arrive in neat threes." : "Lists arrive at their own length." },
    { id: "parallel-negation", name: "Not only… but also", value: Math.round(parallelPer100 * 100) / 100, unit: "per 100 words",
      ai: clamp01(parallelPer100 / 0.4), detail: parallelPer100 >= 0.2 ? "Balanced not-just-X-but-Y constructions." : "Few mirrored constructions." },
    { id: "filler", name: "Filler words", value: round(fillerPer100), unit: "per 100 words",
      ai: clamp01((0.5 - fillerPer100) / 0.5), detail: fillerPer100 < 0.3 ? "No really, just, kind of." : "Everyday filler is present." },
    { id: "hedging", name: "Hedging", value: round(hedgePer100), unit: "per 100 words",
      ai: clamp01((0.3 - hedgePer100) / 0.3), detail: hedgePer100 < 0.15 ? "No might, maybe, I think." : "Doubt is voiced." },
    { id: "first-person", name: "First person", value: round(personPer100), unit: "per 100 words",
      ai: clamp01((0.8 - personPer100) / 0.8), detail: personPer100 < 0.4 ? "No I, me or my." : "A writer is present." },
    { id: "lexical-range", name: "Word variety", value: round(ttr * 100), unit: "% unique",
      ai: clamp01(ttr / Math.max(0.35, Math.min(0.9, 6.5 / Math.sqrt(wordCount))) * 0.35), detail: ttr < 0.4 && wordCount > 120 ? "A narrow set of words repeats." : "Vocabulary keeps growing." },
    { id: "punctuation", name: "Em dashes and semicolons", value: round(dashPer100 + semiPer100), unit: "per 100 words",
      ai: clamp01((dashPer100 + semiPer100 - 0.2) / 1.6), detail: dashPer100 + semiPer100 >= 0.8 ? "Heavy em dash and semicolon traffic." : "Light dash and semicolon traffic." },
    { id: "paragraph-rhythm", name: "Paragraph rhythm", value: round(paraCv), unit: "cv",
      ai: units.length > 1 ? clamp01((0.5 - paraCv) / 0.4) : 0.5, detail: units.length > 1 ? (paraCv < 0.35 ? "Paragraphs come out the same size." : "Paragraph lengths differ.") : "One block, nothing to compare." },
    { id: "long-sentences", name: "Long sentences", value: Math.round(longPct * 100), unit: "% of sentences",
      ai: clamp01((longPct - 0.3) / 0.5), detail: longPct >= 0.6 ? "Most sentences run past 30 words." : "Most sentences finish within 30 words." },
  ];
  const W = { "uniform-length": 1.3, "stock-phrasing": 2.4, "connective-openers": 1.1, "rule-of-three": 1.4, "parallel-negation": 0.8, filler: 0.5, hedging: 0.6, "first-person": 0.9, "lexical-range": 0.7, punctuation: 1.0, "paragraph-rhythm": 0.6, "long-sentences": 0.5 };
  const z = S.reduce((a, s) => a + W[s.id] * (s.ai - 0.5) * 2, 0) - 0.15;
  const p = logistic(z * 1.25);

  const flagged = sentences.filter((s) => s.stock >= 2 || (s.opener && s.words > 25) || s.three > 0 || s.parallel > 0);
  const sentenceScore = (s) => clamp01(0.5 + (s.stock * 0.12) + s.opener * 0.15 + s.three * 0.15 + s.parallel * 0.12 - s.filler * 0.08 - s.person * 0.08 + (s.words >= 30 ? 0.08 : -0.04));
  const marked = sentences.map((s) => ({ text: s.text, score: round(sentenceScore(s) * 100), flags: flagNames(s) }));
  const top = [...S].sort((a, b) => (W[b.id] * Math.abs(b.ai - 0.5)) - (W[a.id] * Math.abs(a.ai - 0.5))).slice(0, 5)
    .map((s) => ({ ...s, direction: s.ai >= 0.5 ? "ai" : "human", weight: round(W[s.id]) }));

  // With a classifier's verdict on each passage (0..1, AI-like), its reading replaces the
  // stylistic estimate; the signals then only name the reasons.
  const unitProb = (i) => (model && Number.isFinite(model.unitProbs[i]) ? clamp01(model.unitProbs[i]) : p);
  const paraResults = units.map((u, i) => {
    const ps = marked.filter((m) => u.includes(m.text.slice(0, 40)));
    const own = unitProb(i);
    const avg = model ? own * 100 : ps.length ? mean(ps.map((m) => m.score)) : p * 100;
    const reasons = new Set(); ps.forEach((m) => m.flags.forEach((f) => reasons.add(f)));
    const ownScore = Math.round(avg);
    const risk = ownScore >= 60 ? "high" : ownScore >= 30 ? "medium" : "low";
    return { excerpt: u.length > 220 ? u.slice(0, 217).trimEnd() + "…" : u, words: words(u).length, score: ownScore, risk, reasons: [...reasons].slice(0, 3) };
  });

  const weighted = model ? units.reduce((a, u, i) => a + unitProb(i) * Math.max(1, words(u).length), 0) / Math.max(1, units.reduce((a, u) => a + Math.max(1, words(u).length), 0)) : p;
  const score = Math.round(weighted * 1000) / 10;
  const margin = Math.min(1, n / 12) * Math.min(1, wordCount / 250) * (model && model.sampled ? 0.85 : 1);
  const strength = Math.abs(weighted - 0.5) * 2;
  const confidence = wordCount < 60 || n < 4 ? "low" : strength < 0.35 || margin < 0.5 ? "low" : strength < 0.7 || margin < 0.85 ? "medium" : "high";
  const notes = [];
  if (wordCount < 60) notes.push("too_short");
  else if (wordCount < 250) notes.push("short");
  if (confidence === "low" && wordCount >= 60) notes.push("mixed");
  if (wordCount > 15000) notes.push("long");

  // The three-way split: how much of the text reads AI-like (60+), AI-refined (30-59) or human-like (under 30), by word.
  const totalUnitWords = Math.max(1, paraResults.reduce((a, u) => a + u.words, 0));
  const shareOf = (fn) => Math.round((paraResults.filter(fn).reduce((a, u) => a + u.words, 0) / totalUnitWords) * 100);
  const humanLikeShare = shareOf((u) => u.risk === "low");
  const aiLikeShare = shareOf((u) => u.risk === "high");
  const refinedShare = Math.max(0, 100 - humanLikeShare - aiLikeShare);

  return {
    version: ENGINE_VERSION, engine: model ? "model" : "heuristic", sampled: Boolean(model && model.sampled), empty: false, wordCount, sentenceCount: n, paragraphCount: units.length,
    score, aiShare: Math.round(score), humanShare: Math.round(100 - score), aiLikeShare, refinedShare, humanLikeShare, confidence, notes,
    signals: top, sentences: marked.slice(0, 600), paragraphs: paraResults.slice(0, 200),
    reading: n ? Math.round(mean(lens) * 10) / 10 : 0,
  };
}

function flagNames(s) {
  const f = [];
  if (s.stock >= 2) f.push("stock-phrasing");
  if (s.opener && s.words > 25) f.push("connective-openers");
  if (s.three > 0) f.push("rule-of-three");
  if (s.parallel > 0) f.push("parallel-negation");
  if (s.em + s.semi > 0) f.push("punctuation");
  if (!f.length && s.words >= 30) f.push("long-sentences");
  return f;
}
const round = (x) => Math.round(x * 100) / 100;
