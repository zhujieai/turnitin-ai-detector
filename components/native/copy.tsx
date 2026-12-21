import { Fragment, type ReactNode } from "react";
import { inline } from "@/components/Layout";

/** Copy whose bold phrases are written **like this**: real emphasis, never the asterisks themselves. */
const bold = (node: ReactNode): ReactNode => {
  if (typeof node === "string") {
    return node.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p, i) => (
      p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>
    ));
  }
  if (Array.isArray(node)) return node.map(bold);
  return node;
};
const prose = (text: string) => bold(inline(text));

type Item = { id?: string; title?: string; text?: string; body?: string; label?: string; description?: string };

/* A table the copy writes as pipe rows, in the kit's scroll wrapper. */
function pipeTable(lines: string[], key: string) {
  const cells = (line: string) => line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const [head, ...rest] = lines.filter((line) => !/^\|[\s|:-]+\|$/.test(line)).map(cells);
  const rows = rest.filter((r) => r.length === head.length);
  if (head.length < 2 || !rows.length) return <p key={key}>{prose(lines.join(" "))}</p>;
  return (
    <div key={key} className="ss-scroll" tabIndex={0} role="region">
      <table className="site-table">
        <thead><tr>{head.map((h, i) => <th key={i} scope="col">{inline(h)}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{inline(c)}</th> : <td key={j}>{inline(c)}</td>))}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Paragraphs, "### " sub-headings, "- " bullet lists and pipe-row tables written in a section body, in order. */

export function proseBlocks(blocks: string[]): ReactNode[] {
  const parts: ReactNode[] = [];
  blocks.forEach((text, i) => {
    if (/^###\s+/.test(text)) {
      parts.push(<h3 key={`h${i}`}>{inline(text.replace(/^###\s+/, ""))}</h3>);
      return;
    }
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines[0].startsWith("|")) return parts.push(pipeTable(lines, `t${i}`));
    if (lines.every((l) => /^-\s+/.test(l))) {
      return parts.push(<ul key={`u${i}`}>{lines.map((l, j) => <li key={j}>{prose(l.replace(/^-\s+/, ""))}</li>)}</ul>);
    }
    parts.push(<p key={`p${i}`}>{prose(lines.join(" "))}</p>);
  });
  return parts;
}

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
    parts.push(...proseBlocks(blocks.map((text) => (/^###\s+/.test(text) ? `### ${text.replace(/^###\s+/, "")}` : text))));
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
      <div key="table" className="ss-scroll" tabIndex={0} role="region">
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
