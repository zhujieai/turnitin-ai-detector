import type { ReactNode } from "react";
import { inline } from "@/components/Layout";

type Item = { id?: string; title?: string; text?: string; body?: string; label?: string; description?: string };

/** A content section's pieces below its prose, in the order the copy lists them. */
export function sectionParts(section: Record<string, unknown>): ReactNode[] {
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
      </dl>,
    );
  }
  const steps = Array.isArray(section.steps) ? (section.steps as Item[]) : [];
  if (steps.length) {
    parts.push(
      <ol className="ss-steps" key="steps">
        {steps.map((step, i) => (
          <li key={step.id ?? i}>
            {step.title || step.label ? <strong>{inline(step.title ?? step.label ?? "")}. </strong> : null}
            {inline(step.text ?? step.body ?? step.description ?? "")}
          </li>
        ))}
      </ol>,
    );
  }
  const table = section.table as { caption?: string; columns?: string[]; rows?: { cells: string[] }[] } | undefined;
  if (table?.columns?.length && table.rows?.length) {
    parts.push(
      <table key="table" className="site-table">
        {table.caption ? <caption>{inline(table.caption)}</caption> : null}
        <thead>
          <tr>
            <th scope="col">{table.columns.length === 4 && table.rows[0].cells.length > table.columns.length ? "" : ""}</th>
            {table.columns.map((column, i) => (i === 0 ? null : <th key={i} scope="col">{inline(column)}</th>))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.cells.map((cell, c) => (c === 0 ? <th key={c} scope="row">{inline(cell)}</th> : <td key={c}>{inline(cell)}</td>))}
            </tr>
          ))}
        </tbody>
      </table>,
    );
  }
  return parts;
}
