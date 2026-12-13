import { scoreDocument, type ScoreResult } from "./detector-engine.mjs";

export type { ScoreResult } from "./detector-engine.mjs";
export { scoreDocument };

/** The free check's limit in words: a document above it is scored on its first 15,000 words and the result says so. */
export const FREE_WORD_LIMIT = 15000;

/** Read a visitor's file (.txt, .md, .pdf) to text. PDF pages are read with pdf.js in the browser. */
export async function fileToText(file: File): Promise<{ text: string; pages?: number }> {
  const name = file.name.toLowerCase();
  if (/\.(txt|md|text|csv)$/i.test(name)) return { text: await file.text() };
  if (file.type === "application/pdf" || name.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([worker.default], { type: "text/javascript" }));
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjs.getDocument({ data, useWorkerFetch: false, useSystemFonts: true, cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/" }).promise;
    const pages: string[] = [];
    const count = Math.min(doc.numPages, 200);
    for (let i = 1; i <= count; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let lastY: number | null = null; let line = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const it = item as { str: string; transform: number[] };
        const y = it.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 3) { pages.push(line); line = ""; }
        line += it.str + (line.endsWith("-") ? "" : " ");
        lastY = y;
      }
      if (line) pages.push(line);
      pages.push("\n\n");
    }
    await doc.cleanup();
    return { text: pages.join("\n"), pages: doc.numPages };
  }
  throw new Error("unsupported");
}

export type ModelStage = { stage: "download" | "load" | "score"; done: number; total: number; label: string };

const MODEL_ID = "onnx-community/chatgpt-detector-roberta-ONNX";
const MODEL_REV = "5e322d03f252be8c091b9d39189cd22269c95192";
const MODEL_LABELS: Record<string, number> = { ChatGPT: 1, Human: 0 };
/** Passages of at most ~220 words, cut on paragraph breaks, for the classifier's 512-token window. */
export function toWindows(text: string): { text: string; unit: number[] }[] {
  const units = text.split(/\n\s*\n|\r\n\s*\r\n/).map((u) => u.trim()).filter(Boolean);
  const windows: { text: string; unit: number[] }[] = [];
  let cur = { text: "", unit: [] as number[] };
  const count = (s: string) => s.split(/\s+/).filter(Boolean).length;
  units.forEach((u, i) => {
    if (cur.text && count(cur.text) + count(u) > 220) { windows.push(cur); cur = { text: "", unit: [] }; }
    cur.text += (cur.text ? "\n\n" : "") + u; cur.unit.push(i);
  });
  if (cur.text) windows.push(cur);
  return windows;
}

/**
 * The real path: the RoBERTa detector (Hello-SimpleAI/chatgpt-detector-roberta, an ONNX export) runs in the
 * browser on each passage; its verdicts set the score and the named reasons come from the text's signals.
 * A long document is scored on 48 evenly spaced passages. Throws when the model cannot be fetched or run.
 */

/** How long one run waits for the classifier before it is scored with the statistical model and the result says so. */
export const MODEL_WAIT_MS = 12000;

type Verdict = { label: string; score: number };
type Classifier = (text: string) => Promise<Verdict | Verdict[]>;

/** One load per page: the first visit downloads the model, and the download goes on for the next run when one run stops waiting. */
let classifierPromise: Promise<Classifier> | null = null;
let lastProgress: ModelStage | null = null;

function loadClassifier(onStage: (s: ModelStage) => void): Promise<Classifier> {
  if (lastProgress) onStage(lastProgress);
  if (!classifierPromise) {
    classifierPromise = (async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      env.allowLocalModels = false;
      // The ONNX runtime runs in its own worker on one thread, so loading and scoring never freeze the page
      // (a static host serves without the cross-origin isolation threads need).
      const made = await pipeline("text-classification", MODEL_ID, {
        revision: MODEL_REV, dtype: "q8", device: "wasm",
        proxy: true, numThreads: 1,
        progress_callback: (p: { status?: string; file?: string; progress?: number; loaded?: number; total?: number }) => {
          if (p.status === "progress" && p.file && p.total) {
            lastProgress = { stage: "download", done: p.loaded ?? 0, total: p.total, label: p.file };
            onStage(lastProgress);
          }
        },
      } as never);
      return made as unknown as Classifier;
    })();
    classifierPromise.catch(() => { classifierPromise = null; lastProgress = null; });
  }
  return classifierPromise;
}

export async function scoreWithModel(text: string, onStage: (s: ModelStage) => void): Promise<ScoreResult> {
  const loaded = await Promise.race([
    loadClassifier(onStage),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("model_not_ready")), MODEL_WAIT_MS)),
  ]);
  const classifier = loaded;
  onStage({ stage: "load", done: 0, total: 1, label: "" });
  const windows = toWindows(text);
  const MAX = 48;
  let picked = windows;
  let sampled = false;
  if (windows.length > MAX) {
    sampled = true;
    picked = windows.filter((_, i) => i % Math.ceil(windows.length / MAX) === 0);
  }
  const unitProbs: number[] = [];
  let done = 0;
  for (const w of picked) {
    done += 1;
    onStage({ stage: "score", done, total: picked.length, label: "" });
    const out = (await classifier(w.text as never)) as unknown;
    const o = (Array.isArray(out) ? out[0] : out) as { label: string; score: number };
    const prob = o.score * (MODEL_LABELS[o.label] ?? 1);
    w.unit.forEach((u) => { unitProbs[u] = Math.min(1, Math.max(0, prob)); });
  }
  // Passages the sampling skipped take the verdict of their nearest scored neighbour.
  const n = windows.length;
  for (let i = 0; i < n; i++) if (unitProbs[i] === undefined) {
    let j = i, k = i;
    while (j >= 0 && unitProbs[j] === undefined) j--;
    while (k < n && unitProbs[k] === undefined) k++;
    unitProbs[i] = unitProbs[j >= 0 ? j : Math.min(k, n - 1)] ?? 0;
  }
  for (let i = 0; i < n; i++) unitProbs[i] = unitProbs[i] ?? 0;
  return scoreDocument(text, { unitProbs, sampled });
}
