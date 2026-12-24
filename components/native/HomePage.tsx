import { Fragment, type ReactNode } from "react";
import { HeroTool, Section, Faq, Closing, Points, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "@/components/native/ScoreTool";
import { siteConfig as config } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { Updated, proseBlocks } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

type Item = { id?: string; title?: string; text?: string; body?: string; label?: string; description?: string };


/** A content section's pieces below its prose, in the order the copy lists them. */
function sectionParts(section: Record<string, unknown>): ReactNode[] {
  const parts: ReactNode[] = [];
  const body = typeof section.body === "string" ? section.body : "";
  if (body) parts.push(...proseBlocks(body.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean)));
  const items = Array.isArray(section.items) ? (section.items as Item[]) : [];
  if (items.length) {
    parts.push(
      <dl className="ss-items" key="items">
        {items.map((item, i) => (
          <div className="ss-item" key={item.id ?? i}>
            {item.title || item.label ? <dt>{inline(item.title ?? item.label ?? "")}</dt> : null}
            <dd>{inline(item.text ?? item.body ?? item.description ?? "")}</dd>
          </div>
        ))}
      </dl>
    );
  }
  const steps = Array.isArray(section.steps) ? (section.steps as Item[]) : [];
  if (steps.length) {
    parts.push(
      <Points
        key="steps"
        ordered
        items={steps.map((step, i) => ({
          key: step.id ? String(step.id) : undefined,
          title: step.title ?? step.label,
          text: step.text ?? step.body ?? step.description ?? "",
        }))}
      />
    );
  }
  /* A table the copy lists is drawn as a table, in the kit's scroll wrapper. */
  const table = section.table as { caption?: string; columns?: string[]; rows?: { cells?: string[] }[] } | undefined;
  const columns = Array.isArray(table?.columns) ? table!.columns : [];
  const rows = Array.isArray(table?.rows) ? table!.rows : [];
  if (columns.length && rows.length) {
    parts.push(
      <div className="ss-scroll" tabIndex={0} role="region" key="table">
        <table className="site-table">
          {table!.caption ? <caption>{inline(String(table!.caption))}</caption> : null}
          <thead>
            <tr>{columns.map((column, i) => <th key={i} scope="col">{inline(String(column))}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.cells?.map((cell, c) => (c === 0
                  ? <th key={c} scope="row">{inline(String(cell))}</th>
                  : <td key={c}>{inline(String(cell))}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return parts;
}

/* Figures drawn in code, one per reading section: the red-pen figure kit (app/site.css .redpen-figure). */
function FlowFigure() {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 150" role="img" aria-labelledby="flow-title">
        <title id="flow-title">Your draft goes to a model that runs in your browser; what comes back is an estimate with the passages that triggered it named.</title>
        <rect x="8" y="10" width="92" height="52" rx="10" className="rp-box" />
        <text x="54" y="41" textAnchor="middle" className="rp-t">Your draft</text>
        <path d="M100 36h30m-8-6 8 6-8 6" className="rp-line" />
        <rect x="130" y="10" width="92" height="52" rx="10" className="rp-box" />
        <text x="176" y="41" textAnchor="middle" className="rp-t">In-browser</text>
        <path d="M222 36h30m-8-6 8 6-8 6" className="rp-line" />
        <rect x="252" y="10" width="60" height="52" rx="10" className="rp-box rp-red-stroke" />
        <text x="282" y="41" textAnchor="middle" className="rp-t rp-red">Estimate</text>
        <path d="M160 62v30" className="rp-line" />
        <rect x="36" y="92" width="248" height="48" rx="10" className="rp-box" />
        <text x="160" y="113" textAnchor="middle" className="rp-s">flagged passages, each with its named reason</text>
        <text x="160" y="131" textAnchor="middle" className="rp-s">and a confidence level, never a verdict</text>
      </svg>
      <figcaption>The check, from draft to result.</figcaption>
    </figure>
  );
}

function EvidenceFigure() {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 150" role="img" aria-labelledby="ev-title">
        <title id="ev-title">A percentage estimates how much prose reads as AI; it cannot show who wrote or edited the text.</title>
        <rect x="8" y="10" width="146" height="56" rx="10" className="rp-box" />
        <text x="81" y="34" textAnchor="middle" className="rp-t">A score can say</text>
        <text x="81" y="54" textAnchor="middle" className="rp-s">how much reads as AI</text>
        <rect x="166" y="10" width="146" height="56" rx="10" className="rp-box" />
        <text x="239" y="34" textAnchor="middle" className="rp-t">It cannot say</text>
        <text x="239" y="54" textAnchor="middle" className="rp-s">who wrote it</text>
        <text x="160" y="94" textAnchor="middle" className="rp-s">so a low or high number is where to look,</text>
        <text x="160" y="112" textAnchor="middle" className="rp-s">not evidence for or against a person.</text>
        <path d="M81 66v14M239 66v14" className="rp-line" />
        <path d="M120 118h80" className="rp-red-line" />
      </svg>
      <figcaption>What a percentage answers, and what it never will.</figcaption>
    </figure>
  );
}

const bands = [
  { label: "0%", note: "no AI", fill: "#2F6B3A" },
  { label: "<20%", note: "asterisk", fill: "#8C9788" },
  { label: "20–40%", note: "yellow", fill: "#C9A227" },
  { label: "40–60%", note: "orange", fill: "#D08A2E" },
  { label: "60–80%", note: "red", fill: "#B3261E" },
  { label: "80–100%", note: "deep red", fill: "#7F1511" },
];

function BandsFigure() {
  return (
    <figure className="redpen-figure">
      <svg viewBox={`0 0 320 ${bands.length * 30 + 14}`} role="img" aria-labelledby="bands-title">
        <title id="bands-title">Turnitin's colour bands: 0 percent, under 20 with an asterisk, 20 to 40 yellow, 40 to 60 orange, 60 to 80 red, 80 to 100 deep red.</title>
        {bands.map((band, i) => {
          const y = 8 + i * 30;
          return (
            <g key={band.label}>
              <rect x="8" y={y} width="22" height="20" rx="4" fill={band.fill} />
              <text x="42" y={y + 15} className="rp-t">{band.label}</text>
              <text x="118" y={y + 15} className="rp-s">{band.note}</text>
              <text x="312" y={y + 15} textAnchor="end" className="rp-s">{i === 0 ? "nothing flagged" : i < 3 ? "skim the flagged parts" : "revise, then re-check"}</text>
            </g>
          );
        })}
      </svg>
      <figcaption>The report's colour bands, and what each one asks of you.</figcaption>
    </figure>
  );
}

/* A flagged passage, read three ways: what the false-positive steps ask of each highlight. */
function ReviewFigure() {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 150" role="img" aria-labelledby="review-title">
        <title id="review-title">Each flagged passage is checked for a quote or citation, a template phrase and even sentence lengths; what you find becomes a note for your record.</title>
        <rect x="8" y="12" width="104" height="48" rx="10" className="rp-box rp-red-stroke" />
        <text x="60" y="33" textAnchor="middle" className="rp-t rp-red">Flagged passage</text>
        <text x="60" y="50" textAnchor="middle" className="rp-s">highlighted in the report</text>
        <path d="M112 36h22m-8-6 8 6-8 6" className="rp-line" />
        <rect x="134" y="8" width="178" height="26" rx="8" className="rp-box" />
        <text x="223" y="25" textAnchor="middle" className="rp-s">Quoted or cited? It does not count against you.</text>
        <rect x="134" y="40" width="178" height="26" rx="8" className="rp-box" />
        <text x="223" y="57" textAnchor="middle" className="rp-s">A template phrase? Rewrite it in your own words.</text>
        <rect x="134" y="72" width="178" height="26" rx="8" className="rp-box" />
        <text x="223" y="89" textAnchor="middle" className="rp-s">Even sentence lengths? Vary them, then re-check.</text>
        <path d="M60 60v30" className="rp-line" />
        <rect x="8" y="94" width="304" height="46" rx="10" className="rp-box" />
        <text x="160" y="113" textAnchor="middle" className="rp-t">Keep a note for your record</text>
        <text x="160" y="131" textAnchor="middle" className="rp-s">what you found, the draft you checked, the date and the result</text>
      </svg>
      <figcaption>One flagged passage, the three questions to ask it, and the note to keep.</figcaption>
    </figure>
  );
}

/* Rewrite, re-check, compare: the loop the false-positive steps end with. */
function RecheckFigure() {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 150" role="img" aria-labelledby="recheck-title">
        <title id="recheck-title">Rewrite the flagged passages, run the check again, compare the two results, and keep both with your drafts so you can show how the text was made.</title>
        <rect x="8" y="30" width="88" height="46" rx="10" className="rp-box" />
        <text x="52" y="50" textAnchor="middle" className="rp-t">Rewrite</text>
        <text x="52" y="66" textAnchor="middle" className="rp-s">flagged passages only</text>
        <path d="M96 53h28m-8-6 8 6-8 6" className="rp-line" />
        <rect x="124" y="30" width="88" height="46" rx="10" className="rp-box" />
        <text x="168" y="50" textAnchor="middle" className="rp-t">Re-check</text>
        <text x="168" y="66" textAnchor="middle" className="rp-s">same tool, new draft</text>
        <path d="M212 53h28m-8-6 8 6-8 6" className="rp-line" />
        <rect x="240" y="30" width="72" height="46" rx="10" className="rp-box rp-red-stroke" />
        <text x="276" y="50" textAnchor="middle" className="rp-t rp-red">Compare</text>
        <text x="276" y="66" textAnchor="middle" className="rp-s">did it move?</text>
        <path d="M168 76v18" className="rp-line" />
        <rect x="36" y="96" width="264" height="44" rx="10" className="rp-box" />
        <text x="168" y="114" textAnchor="middle" className="rp-t">Keep both results</text>
        <text x="168" y="131" textAnchor="middle" className="rp-s">with your notes, outlines and earlier drafts</text>
      </svg>
      <figcaption>Rewrite, re-check, compare, and keep the trail.</figcaption>
    </figure>
  );
}

/** A figure that follows a section's content across the full column, rather than standing in a short aside beside it. */
const figureAfter: Record<string, () => ReactNode> = {
  "turnitin-score-meaning": BandsFigure,
};

/* Sections whose figure stands beside the prose (Section's aside) instead of after it: no empty half beside a reading column. */
const asideFor: Record<string, () => ReactNode> = {
  "how-it-works": FlowFigure,
  "detector-accuracy": EvidenceFigure,
  "before-you-submit": RecheckFigure,
};

/* Reading figures set into a long section, after the paragraph whose point they draw (index = paragraph order in the body). */
const figuresWithin: Record<string, Record<number, () => ReactNode>> = {
  "false-positive-steps": { 1: ReviewFigure, 3: RecheckFigure },
};

function partsWithFigures(section: Record<string, unknown>): ReactNode[] {
  const within = section.id ? figuresWithin[String(section.id)] : undefined;
  if (!within) return sectionParts(section);
  return sectionParts(section).flatMap((part, i) => (within[i] ? [part, within[i]()] : [part]));
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const faq = content.faq ?? [];
  const toolId = "tool";
  const updated = typeof content.dateModified === "string" ? content.dateModified : "";
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";
  return (
    <>
      <SiteHeader config={config} route="/" />
      <main id="main">
        <HeroTool
          id={toolId}
          title={content.h1}
          intro={content.heroText}
          className="home-tool"
        >
          <ScoreTool strings={strings} />
        </HeroTool>
        {sections.map((section, index) => (
          <Fragment key={String(section.id ?? index)}>
          {String(section.id) === "turnitin-score-meaning" ? <span id="score-guide" className="ss-anchor" /> : null}
          <Section
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 1}
            aside={section.id && asideFor[String(section.id)] ? asideFor[String(section.id)]() : undefined}
          >
            {partsWithFigures(section)}
            {String(section.id) === "before-you-submit"
              ? (() => {
                  const shot = (config.assetPlan ?? []).find((a) => a.route === "/" && a.sectionId === "before-you-submit" && a.path);
                  if (!shot) return null; const credit = (shot as { attribution?: string }).attribution;
                  return (
                    <figure className="attributed-figure">
                      <img src={shot.path} alt={shot.alt ?? ""} width={1880} height={1253} loading="lazy" />
                      {credit ? <figcaption>{credit}</figcaption> : null}
                    </figure>
                  );
                })()
              : null}
            {section.id && figureAfter[String(section.id)] ? figureAfter[String(section.id)]() : null}
          </Section>
          </Fragment>
        ))}
        {faq.length ? (
          <Section id="faq" title={strings.faqTitle}>
            <Faq items={faq.map((item: { question: string; answer: string }) => ({ question: item.question, answer: item.answer }))} />
          </Section>
        ) : null}
        <div className="ss-anchor" id="start" />
        <Closing
          id="check-again"
          title={content.ctas?.[0]?.label ?? strings.toolStart}
          line={strings.closingLine}
          action={
            <a className="ss-primary" href={`#${toolId}`} data-shipsite-cta data-shipsite-moment="page">
              {content.ctas?.[0]?.label ?? strings.toolStart}
            </a>
          }
        />
        {updatedLabel ? (
          <Updated date={updated} label={updatedLabel} />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
