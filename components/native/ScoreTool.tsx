"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ToolFrame } from "@/components/Layout";
import { fileToText, FREE_WORD_LIMIT, scoreDocument, scoreWithModel, type ModelStage } from "@/lib/detector";
import type { ScoreResult } from "@/lib/detector";
import type { UiStrings, UiStringKey } from "@/lib/ui-strings";
import { fill } from "@/lib/ui-strings";
import { SAMPLE_CREDIT, SAMPLE_TEXT } from "@/lib/sample-passage";

const FILE_LIMIT = 8 * 1024 * 1024;
const MODEL_BUDGET_MS = 45_000;
const MAX_WORDS = 15000;
const FLAG_KEYS = ["stock-phrasing", "connective-openers", "rule-of-three", "parallel-negation", "punctuation", "long-sentences"] as const;

type Flag = (typeof FLAG_KEYS)[number];
type Phase = "idle" | "working" | "result" | "error";

const flagLabel: Record<Flag, UiStringKey> = {
  "stock-phrasing": "flagStockPhrasing",
  "connective-openers": "flagConnectiveOpeners",
  "rule-of-three": "flagRuleOfThree",
  "parallel-negation": "flagParallelNegation",
  punctuation: "flagPunctuation",
  "long-sentences": "flagLongSentences",
};

function ScoreDial({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  return (
    <svg className="pen-dial" viewBox="0 0 128 128" role="img" aria-label={`${score}%`}>
      <circle className="pen-dial-track" cx="64" cy="64" r={r} fill="none" strokeWidth="10" />
      <circle className="pen-dial-arc" cx="64" cy="64" r={r} fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${dash} ${c}`} transform="rotate(-90 64 64)" />
      <text className="pen-dial-number" x="64" y="70" textAnchor="middle">{score}<tspan className="pen-dial-unit">%</tspan></text>
    </svg>
  );
}

export default function ScoreTool({ strings, defaultText = "" }: { strings: UiStrings; defaultText?: string }) {
  const [text, setText] = useState(defaultText);
  const [fileName, setFileName] = useState("");
  const [over, setOver] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorCode, setErrorCode] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const [fallback, setFallback] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageLine, setStageLine] = useState("");
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [entered, setEntered] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const live = useRef(0);
  /** Largest model size the download progress has reported, in bytes. */
  const liveBytes = useRef(0);

  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const ready = words > 0;

  useEffect(() => {
    if (phase === "result") {
      const id = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(id);
    }
    setEntered(false);
  }, [phase]);

  const report = useMemo(() => {
    if (!result || result.empty) return "";
    const lines = [
      `${strings.toolScoreLabel}: ${result.score}% (${strings.toolEstimate})`,
      `${strings.toolConfidenceLabel}: ${strings[result.confidence === "high" ? "toolConfidenceHigh" : result.confidence === "medium" ? "toolConfidenceMedium" : "toolConfidenceLow"]}`,
      `${strings.toolHuman} ${Math.round(result.humanShare)}% · ${strings.toolAi} ${Math.round(result.aiShare)}%`,
      fill(strings.toolWordCount, { count: result.wordCount }),
      "",
      strings.toolReasonsTitle,
      ...result.paragraphs.map((p, i) => `${i + 1}. ${p.excerpt}\n   Risk: ${strings[p.risk === "high" ? "toolRiskHigh" : p.risk === "medium" ? "toolRiskMedium" : "toolRiskLow"]}. ${fill(strings.toolParagraphReason, { score: Math.round(p.score * 100), flags: p.reasons.map((f) => strings[flagLabel[f as Flag] ?? "flagStockPhrasing"]).join(", ") || "—" })}`),
    ];
    return lines.join("\n");
  }, [result, strings]);

  const onStage = (s: ModelStage) => {
    if (s.stage === "download") {
      const mb = (n: number) => (n / 1048576).toFixed(0);
      liveBytes.current = Math.max(liveBytes.current, s.total);
      setProgress(Math.min(80, Math.round((s.done / liveBytes.current) * 80)));
      setStageLine(fill(strings.toolStageDownload, { done: mb(s.done), total: mb(liveBytes.current) }));
    } else if (s.stage === "load") {
      setProgress(82);
      setStageLine(strings.toolStageLoad);
    } else {
      setProgress(80 + Math.round((s.done / Math.max(1, s.total)) * 20));
      setStageLine(fill(strings.toolStageScore, { done: s.done, total: s.total }));
    }
  };

  const run = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      textarea.current?.focus();
      return;
    }
    const mine = ++live.current;
    setPhase("working");
    setErrorCode(undefined);
    setFallback(false);
    setProgress(0);
    setStageLine(strings.toolChecking);
    setResult(null);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const limit = trimmed.split(/(?=\s)/).slice(0, MAX_WORDS).join("");
      let scored: ScoreResult;
      try {
        const modelRun = scoreWithModel(limit, (s) => { if (live.current === mine) onStage(s); });
        // The first visit downloads the model (about 125 MB): a slow connection must not
        // leave the visitor on a frozen wait, so the on-device estimate answers past the budget.
        const budget = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("model_timeout")), MODEL_BUDGET_MS);
        });
        scored = await Promise.race([modelRun, budget]);
        void modelRun.catch(() => {});
      } catch {
        if (live.current !== mine) return;
        scored = scoreDocument(limit);
        setFallback(true);
      }
      if (live.current !== mine) return;
      setResult(scored);
      setPhase("result");
      document.getElementById("score-result")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch {
      if (live.current !== mine) return;
      setErrorCode("provider_error");
      setPhase("error");
    }
  }, [strings]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    const mine = ++live.current;
    setMessage("");
    setErrorCode(undefined);
    if (file.size > FILE_LIMIT) { setErrorCode("too_large"); setPhase("error"); return; }
    setPhase("working");
    setProgress(10);
    setStageLine(fill(strings.toolStageRead, { name: file.name }));
    try {
      const { text: loaded } = await fileToText(file);
      if (live.current !== mine) return;
      if (!loaded.trim()) throw new Error("empty");
      setText(loaded);
      setFileName(file.name);
      setMessage(fill(strings.toolLoaded, { name: file.name }));
      setResult(null);
      setPhase("idle");
    } catch (error) {
      if (live.current !== mine) return;
      const name = file.name.toLowerCase();
      console.warn("file could not be opened", error);
      const code =error instanceof Error && error.message === "unsupported" ? "unsupported_format" : "provider_error";
      setErrorCode(code);
      setPhase("error");
    }
  }, [strings]);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setOver(false);
    void onFile(event.dataTransfer.files?.[0]);
  };

  const onSample = () => {
    live.current += 1;
    setText(SAMPLE_TEXT);
    setFileName("");
    setResult(null);
    setMessage("");
    setErrorCode(undefined);
    setPhase("idle");
  };

  const onClear = () => {
    live.current += 1;
    setText("");
    setFileName("");
    setResult(null);
    setMessage("");
    setPhase("idle");
    textarea.current?.focus();
  };

  const onCopy = async () => {
    // Clipboard API first; a browser that refuses it (no permission, an insecure context) gets the selection fallback.
    let ok = false;
    try { await navigator.clipboard.writeText(report); ok = true; } catch { ok = false; }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = report; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
    }
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 1800);
  };

  const onDownload = () => {
    const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "ai-score-report.txt"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const notes = (result?.notes ?? []) as string[];
  const confidenceKey: UiStringKey = !result || result.confidence === "low" ? "toolConfidenceLow" : result.confidence === "medium" ? "toolConfidenceMedium" : "toolConfidenceHigh";
  const verdict: UiStringKey = !result || (result.score >= 35 && result.score < 70) ? "toolVerdictMedium" : result.score >= 70 ? "toolVerdictHigh" : "toolVerdictLow";
  const paragraphs = result?.paragraphs ?? [];
  const flagged = (result?.sentences ?? []).filter((s) => s.flags.length > 0).slice(0, 12);
  const shownWords = result ? Math.min(result.wordCount, FREE_WORD_LIMIT) : 0;
  const busy = phase === "working";
  const state = phase === "error" ? "error" : phase === "result" ? "success" : busy ? "working" : "idle";

  const input = (
    <>
      <label className="score-label" htmlFor="score-text">{strings.toolPasteLabel}</label>
      <div
        className={"score-drop" + (over ? " is-over" : "")}
        data-ready={ready ? "" : undefined}
        data-tool-input-root
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <textarea
          id="score-text"
          ref={textarea}
          data-tool-input="draft"
          className="score-text"
          spellCheck={false}
          placeholder={strings.toolNeedText}
          value={text}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => { setText(e.target.value); setResult(null); setPhase("idle"); }}
        />
        <div className="score-file-row">
          <button type="button" className="score-btn-file" onClick={() => fileInput.current?.click()}>{strings.toolChooseFile}</button>
          <input ref={fileInput} type="file" aria-label={strings.toolChooseFile} accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" className="score-file" data-tool-input="file" onChange={(e) => void onFile(e.target.files?.[0])} />
          <span className="score-drop-hint">{fileName || fill(strings.toolDropHint, { limit: "8 MB" })}</span>
          {text ? <button type="button" className="score-link" onClick={onClear} aria-label={strings.toolClearLabel}>{strings.toolClear}</button> : <button type="button" className="score-link score-sample" data-shipsite-example onClick={onSample}>{strings.toolTrySample}</button>}
        </div>
        <p className="score-credit" data-shipsite-example-credit>{strings.toolSampleCredit}</p>
      </div>
      {phase === "error" ? (
        <p className="score-error" role="alert" data-error={errorCode}>
          {errorCode === "empty" ? strings.toolNeedText : errorCode === "too_large" ? fill(strings.toolTooLarge, { limit: "8 MB" }) : errorCode === "unsupported_format" ? strings.toolUnsupported : strings.toolReadFailed}
        </p>
      ) : null}
      <div className="score-actions">
        <button
          type="button"
          data-tool-start
          data-jtbd-action="ai-score-check"
          className="ss-primary score-start"
          aria-busy={busy}
          onClick={() => { if (busy) return; if (!ready) { setErrorCode("empty"); setPhase("error"); textarea.current?.focus(); return; } void run(text); }}
        >
          {busy ? strings.toolChecking : strings.toolStart}
        </button>
        <p className="score-hint">
          {!ready ? strings.toolPasteHint : phase === "idle" ? `${fill(strings.toolWordCount, { count: words })} · ${strings.toolPasteHint}` : strings.toolPasteHint}
        </p>
      </div>
      {message && phase !== "result" ? <p className="score-message" role="status">{message}</p> : null}
    </>
  );

  const output = busy ? (
    <div className="score-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={strings.toolChecking}>
      <span style={{ width: `${Math.max(4, progress)}%` }} />
      <p role="status">{stageLine || strings.toolChecking}</p>
    </div>
  ) : phase === "result" && result && !result.empty ? (
    <div className="score-result" id="score-result" data-tool-output data-enter={entered ? "" : undefined}>
      {message ? <p className="score-message" role="status">{message}</p> : null}
      {fallback ? <p className="score-fallback" role="status">{strings.toolFallbackNote}</p> : null}
      <div className="score-top">
        <ScoreDial score={result.score} />
        <div className="score-verdict">
          <p className="score-score-label">{strings.toolScoreLabel}</p>
          <p className="score-verdict-line">{strings[verdict]}</p>
          <p className="score-confidence">{strings[confidenceKey]}</p>
          <p className="score-counts">{fill(strings.toolWordCount, { count: shownWords })} · {strings.toolEstimate}</p>
        </div>
      </div>
      <div className="score-mix" aria-hidden="true">
        <span className="score-mix-refined" style={{ width: `${Math.max(result.refinedShare, 2)}%` }} />
        <span className="score-mix-human" style={{ width: `${Math.round(result.humanLikeShare)}%` }} />
      </div>
      <p className="score-mix-legend"><span><i className="score-key score-key-human" />{strings.toolHumanLike} {Math.round(result.humanLikeShare)}%</span><span><i className="score-key score-key-refined" />{strings.toolAiRefined} {Math.round(result.refinedShare)}%</span><span><i className="score-key score-key-ai" />{strings.toolAi} {Math.round(result.aiLikeShare)}%</span></p>
      {notes.length ? <ul className="score-notes">{notes.map((n, i) => <li key={i}>{noteText(n, result, strings)}</li>)}</ul> : null}

      {paragraphs.length ? (
        <div className="score-reasons">
          <h3 className="score-sub">{strings.toolReasonsTitle}</h3>
          <ol className="score-paras">
            {paragraphs.map((p, i) => (
              <li key={i} className="score-para" data-level={p.risk}>
                <p className="score-excerpt">{p.excerpt}</p>
                <p className="score-why">
                  <strong>{strings.toolRiskLabel}: {strings[p.risk === "high" ? "toolRiskHigh" : p.risk === "medium" ? "toolRiskMedium" : "toolRiskLow"]}</strong>
                  <span className="score-para-reason">{p.reasons.length ? fill(strings.toolParagraphReason, { score: p.score, flags: p.reasons.map((f) => strings[flagLabel[f as Flag] ?? "flagStockPhrasing"]).join(", ") }) : fill(strings.toolParagraphPlain, { score: p.score })}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>
      ) : <p className="score-none">{strings.toolNoReasons}</p>}

      <div className="score-report">
        <h3 className="score-sub">{strings.toolReportTitle}</h3>
        <div className="score-report-row">
          <button type="button" className="score-btn-file" data-shipsite-export onClick={onDownload}>{strings.toolDownloadReport}</button>
          <button type="button" className="score-btn-file" onClick={() => void onCopy()}>{copied ? strings.toolCopied : strings.toolCopyReport}</button>
        </div>
        <p className="score-visually-hidden" data-tool-result>{JSON.stringify({ score: result.score, confidence: result.confidence, paragraphs: result.paragraphs.length, risks: paragraphs.map((p) => p.risk).join(", "), wordCount: result.wordCount, reason: paragraphs.map((p) => p.reasons.join(", ")).join("; ") })}</p>
      </div>
    </div>
  ) : undefined;

  const surfaceState = phase === "working" ? "working" : phase === "error" ? "error" : output ? "success" : "idle";
  return (
    <div className="score-surface" data-capability="ai-score-check" data-operation="ai-score-check" data-state={surfaceState}>
    <ToolFrame
      id="score-check"
      label={strings.toolScoreLabel}
      className={"score-tool" + (output ? " has-output" : "")}
      data-state={state}
      input={input}
      result={output}
      state={state}
      error={phase === "error" ? errorCode : undefined}
    />
    </div>
  );
}

function noteText(note: string, result: ScoreResult, strings: UiStrings): string {
  if (note === "too_short") return fill(strings.noteTooShort, { count: result.wordCount });
  if (note === "truncated") return fill(strings.noteTruncated, { limit: FREE_WORD_LIMIT });
  if (note === "not_english") return strings.noteNotEnglish;
  if (note === "mixed") return strings.noteMixed;
  return note;
}
