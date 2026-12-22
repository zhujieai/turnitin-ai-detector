// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, plain-language states and errors.
// Primary text (source language): English. Secondary languages are added
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  skipToContent: "Skip to content",
  menuOpen: "Menu",
  footerEstimate: "Every score is an estimate, not an official Turnitin result.",
  closingTitle: "Back to the AI score check",
  pricingNote: "Prices are in US dollars. Sales are not open yet.",
  faqTitle: "Questions about the check",
  closingLine: "Paste a draft and read its red-pen notes before you hand it in.",

  // The checker's inputs
  toolPasteLabel: "Paste your essay or draft",
  toolPasteHint: "Checked on this device. Nothing is uploaded.",
  toolChooseFile: "Choose a file",
  toolDropHint: "PDF or TXT, up to {limit}",
  toolTooLarge: "This file is over {limit}. Pick a smaller one or paste the text.",
  toolUnsupported: "This file type can't be read. Use a PDF or a TXT file.",
  toolReadFailed: "This file could not be opened. If it is a scanned PDF, paste its text instead.",
  toolLoaded: "{name} loaded into the paste field.",
  toolTrySample: "Try a sample passage",
  toolSampleCredit: "Sample text: O. Henry, The Gift of the Magi (1906), from Project Gutenberg, public domain in the United States.",
  toolNeedText: "Paste your draft first",
  toolStart: "Check this text",
  toolChecking: "Checking…",
  toolWordCount: "{count} words",
  toolClear: "Clear",
  toolClearLabel: "Clear the text and result",

  // The result
  toolScoreLabel: "Estimated AI score",
  toolVerdictHigh: "High chance AI-generated",
  toolVerdictMedium: "Mixed: some passages read as AI",
  toolVerdictLow: "Mostly human-written",
  toolConfidenceLabel: "Confidence",
  toolStageRead: "Reading {name}…",
  toolStageDownload: "Loading the detector model, {done} of {total} MB. It is kept for next time.",
  toolStageLoad: "Starting the detector…",
  toolStageScore: "Reading passage {done} of {total}…",
  toolFallbackNote: "The detector model is not ready on this device yet, so this estimate rests on the text's own signals only.",
  toolConfidenceHigh: "high confidence, estimated on this device",
  toolConfidenceMedium: "medium confidence, estimated on this device",
  toolConfidenceLow: "low confidence, estimated on this device",
  toolHuman: "Human-written",
  toolAi: "AI-generated",
  toolHumanLike: "Human-like",
  toolAiRefined: "AI-refined",
  toolAiLike: "AI-like",
  toolRiskLabel: "Risk",
  toolRiskHigh: "High risk",
  toolRiskMedium: "Medium risk",
  toolRiskLow: "Low risk",
  toolReasonsTitle: "Reasons by paragraph",
  toolSentencesTitle: "Flagged sentences",
  toolNoReasons: "No paragraph stood out. The estimate rests on the text as a whole.",
  toolNoSentences: "No single sentence was flagged.",
  toolReportTitle: "Your report",
  toolEstimate: "An estimated score, not an official Turnitin score.",
  toolCopyReport: "Copy report",
  toolCopied: "Copied",
  toolDownloadReport: "Download report (.txt)",

  // What a flag is called
  flagStockPhrasing: "stock phrasing",
  flagConnectiveOpeners: "connective openers",
  flagRuleOfThree: "rule of three",
  flagParallelNegation: "parallel negation",
  flagPunctuation: "punctuation pattern",
  flagLongSentences: "long sentences",
  toolParagraphReason: "reads {score}% AI-like on {flags}",
  toolParagraphPlain: "reads {score}% AI-like",

  // Notes the result carries
  noteTooShort: "Only {count} words: under 40 words is too little to judge, so this is a low confidence guess.",
  noteTruncated: "Checked the first {limit} words of a longer text.",
  noteNotEnglish: "This text looks mostly non-English. The estimate is unreliable for it.",
  noteMixed: "Some passages read as human and others as AI-generated.",

  // Contact form
  contactNameLabel: "Your name",
  contactEmailLabel: "Email for the reply",
  contactMessageLabel: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Your message was stored. We reply to the email you gave.",
  contactError: "The message was not sent. Check the fields and try again.",
  contactInvalid: "Add a message and a valid email.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill a string's {placeholders}. */
export function fill(text: string, values: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
