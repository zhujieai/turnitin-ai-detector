export type Flag = "stock-phrasing" | "connective-openers" | "rule-of-three" | "parallel-negation" | "punctuation" | "long-sentences";
export type Signal = { id: string; name: string; value: number; unit: string; ai: number; detail: string; direction: "ai" | "human"; weight: number };
export type ScoreResult = {
  version: string; empty: boolean; wordCount: number; score: number; aiShare: number; humanShare: number;
  confidence: "low" | "medium" | "high"; notes: string[]; signals: Signal[];
  sentences: { text: string; score: number; flags: Flag[] }[];
  paragraphs: { excerpt: string; words: number; score: number; reasons: string[] }[];
  engine: "model" | "heuristic"; sampled: boolean;
  sentenceCount: number; paragraphCount: number; reading: number;
};
export const ENGINE_VERSION: string;
export function scoreDocument(input: string, model?: { unitProbs: number[]; sampled?: boolean }): ScoreResult;
export function splitSentences(text: string): string[];
