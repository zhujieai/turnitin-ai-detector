import type { ReactNode } from "react";
import { inline } from "@/components/Layout";

type Item = { id?: string; title?: string; text?: string; body?: string; label?: string; description?: string };

/** A content section's pieces below its prose, in the order the copy lists them. */
export function sectionParts(section: Record<string, unknown>): ReactNode[] {
  const parts: ReactNode[] = [];
  const body = typeof section.body === "string" ? section.body : "";
  if (body) {
    // A "### " line in the copy is a sub-heading of the section; it renders as h3, the paragraph after it as p.
    const blocks = body
      .replace(/^###\s+(.+?)\s*$/gm, "\u0000$1\u0000")
      .split(/\n{2,}|\u0000/)
      .map((t) => t.trim())
      .filter(Boolean);
    blocks.forEach((text, i) => {
      if (/^###\s+/.test(text)) {
        parts.push(<h3 key={`h${i}`}>{inline(text.replace(/^###\s+/, ""))}</h3>);
        return;
      }
      parts.push(<p key={`p${i}`}>{inline(text)}</p>);
    });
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
      </dl>,
    );
  }
  const steps = Array.isArray(section.steps) ? (section.steps as Item[]) : [];
  if (steps.length) {
    parts.push(
      <ol className="ss-steps" key="steps">
        {steps.map((step, i) => (
          <li key={step.id ?? i}>
            {step.title || step.label ? <strong>{inline(step.title ?? step.label ?? "")}</strong> : null}
            {inline(step.text ?? step.body ?? step.description ?? "")}
          </li>
        ))}
      </ol>,
    );
  }
  const table = section.table as { caption?: string; columns?: string[]; rows?: { cells: string[] }[] } | undefined;
  if (table?.columns?.length && table.rows?.length) {
    parts.push(
      <div key="table" className="ss-scroll">
      <table className="site-table">
        {table.caption ? <caption>{inline(table.caption)}</caption> : null}
        <thead>
          {/* One header cell per column: the first column's values are the row headers below its label. */}
          <tr>
            {table.columns.map((column, i) => (<th key={i} scope="col">{inline(column)}</th>))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.cells.map((cell, c) => (c === 0 ? <th key={c} scope="row">{inline(cell)}</th> : <td key={c}>{inline(cell)}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>,
    );
  }
  return parts;
}

/** The page's last-updated line, on the same feature edge as the page's other blocks. */
export function Updated({ date, label }: { date: string; label: string }) {
  return (
    <div className="ss-lines">
      <div className="ss-container">
        <p className="legal-meta home-updated">
          Last updated <time dateTime={date}>{label}</time>.
        </p>
      </div>
    </div>
  );
}
