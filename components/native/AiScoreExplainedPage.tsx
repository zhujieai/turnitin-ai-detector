import { Section, Faq, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts, Updated } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** The visitor's table cells: first cell is the range, e.g. "0–20% (none)" or "41–60% (***)" or "81–100%". */
/** A run of two or three asterisks with a hair space between them: still Turnitin's star notation, never markdown emphasis. */
const stars = (text: string) => text.replace(/\*{2,}/g, (run) => run.split("").join("\u200A"));
const RANGE = /(\d+)\s*[–-]\s*(\d+)%/;

function ScoreScale({ rows }: { rows: { cells: string[] }[] }) {
  const bands = rows
    .map((row) => {
      const m = row.cells?.[0]?.match(RANGE);
      return m ? { from: Number(m[1]), to: Number(m[2]), label: row.cells[0], meaning: row.cells[1] ?? "" } : null;
    })
    .filter((b): b is { from: number; to: number; label: string; meaning: string } => b !== null)
    .sort((a, b) => a.from - b.from);
  if (bands.length < 2) return null;
  return (
    <figure className="score-scale" aria-label="Turnitin AI score ranges from 0 to 100 percent">
      <div className="score-scale-bar" role="img" aria-label={bands.map((b) => stars(`${b.label}: ${b.meaning}`)).join(". ")}>
        {bands.map((b, i) => (
          <span
            key={b.label}
            data-band={i}
            style={{ flex: `${Math.max(1, b.to - b.from)} 0 0%` }}
          />
        ))}
      </div>
      <ol className="score-scale-legend">
        {bands.map((b, i) => (
          <li key={b.label}>
            <span className="score-scale-chip" data-band={i} aria-hidden="true" />
            <span>{stars(b.label)}</span>
          </li>
        ))}
      </ol>
      <figcaption>{bands.map((b) => stars(`${b.label} ${b.meaning}`)).join(" · ")}</figcaption>
    </figure>
  );
}

/** The AI score guide: the ranges as one drawn scale over the table, then why results differ, then back into the tool. */
export default function AiScoreExplainedPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const rangeTable = (sections.find((s) => Array.isArray((s.table as { rows?: unknown[] } | undefined)?.rows))?.table ?? null) as
    | { caption?: string; columns?: string[]; rows?: { cells: string[] }[] }
    | null;
  const faq = content.faq ?? [];
  const faqNote = (content as { faqNote?: string }).faqNote;
  const updated = typeof content.dateModified === "string" ? content.dateModified : (config.routes.find((route) => route.path === "/turnitin-ai-score-explained/")?.lastModified ?? "");
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";
  return (
    <>
      <SiteHeader config={config} route="/turnitin-ai-score-explained/" />
      <main id="main" className="page guide-page">
        <Section id="score-meaning" level={1} title={content.h1} lead={content.heroText || content.description}>
          {content.ctas?.length ? (
            <p className="about-ctas">
              {(content.ctas as { label?: string; href: string; primary?: boolean }[]).map((cta) => (
                <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
        </Section>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 0}
            className="guide-section"
          >
            {section.id === "what-the-score-means" && rangeTable?.rows?.length ? <ScoreScale rows={rangeTable.rows} /> : null}
            {sectionParts(section)}
            {String(section.id) === "closing" ? (
              <p className="about-ctas">
                <a className="ss-primary" href="/#tool" data-shipsite-cta data-shipsite-moment="page">{strings.toolStart}</a>
                <a className="ss-secondary" href="/turnitin-ai-detector-alternative/">How this free checker compares with Turnitin's report</a>
              </p>
            ) : null}
          </Section>
        ))}
        {updatedLabel ? <Updated date={updated} label={updatedLabel} /> : null}
        {faq.length ? (
          <Section id="faq" title={((content as { faqTitle?: string }).faqTitle ?? strings.faqTitle)} className="guide-faq">
            <Faq items={faq as { question: string; answer: string }[]} />
            {faqNote ? <p>{inline(faqNote)}</p> : null}
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
