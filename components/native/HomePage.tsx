import type { ReactNode } from "react";
import { HeroTool, Section, Faq, Closing, Points, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ScoreTool from "@/components/native/ScoreTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "@/components/native/registry";

type Item = { id?: string; title?: string; text?: string; body?: string; label?: string; description?: string };

/** A content section's pieces below its prose, in the order the copy lists them. */
function sectionParts(section: Record<string, unknown>): ReactNode[] {
  const parts: ReactNode[] = [];
  const body = typeof section.body === "string" ? section.body : "";
  if (body) {
    body.split(/\n{2,}/).filter((t) => t.trim()).forEach((text, i) => parts.push(<p key={`p${i}`}>{inline(text)}</p>));
  }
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
      <div className="ss-scroll" key="table">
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
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 1}
          >
            {sectionParts(section)}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title={strings.faqTitle}>
            <Faq items={faq.map((item: { question: string; answer: string }) => ({ question: item.question, answer: item.answer }))} />
          </Section>
        ) : null}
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
          <div className="ss-container">
            <p className="legal-meta home-updated">
              Last updated <time dateTime={updated}>{updatedLabel}</time>.
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
