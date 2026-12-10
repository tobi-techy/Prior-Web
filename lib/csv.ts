/**
 * CSV for the console's exports. RFC 4180 quoting, CRLF rows, and one extra rule: a cell that starts
 * with a spreadsheet formula character is prefixed with an apostrophe, so opening an export cannot
 * run `=HYPERLINK(...)` or `+cmd|...` from a token symbol or a subject id.
 */
import type { Case } from "./types";

/** Characters that make Excel, Numbers and Sheets treat a cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value == null) return "";
  let text = String(value);
  // A real number is never a formula; only text that starts like one is neutralised.
  if (typeof value !== "number" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly (string | number | boolean | null | undefined)[])[]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","));
  return `${lines.join("\r\n")}\r\n`;
}

const CASE_HEADERS = [
  "case_id",
  "token",
  "decision",
  "outcome",
  "pnl_usd",
  "counterfactual",
  "size_usd",
  "decided_at",
  "subject",
  "strategy",
  "needs_review",
];

/** The loaded cases, in the order they are on screen. Numbers stay unformatted so a spreadsheet can sum them. */
export function casesCsv(rows: readonly Case[]): string {
  return toCsv(
    CASE_HEADERS,
    rows.map((c) => [
      c.id,
      c.token,
      c.decision,
      c.outcome,
      c.pnlUsd,
      c.counterfactual,
      c.sizeUsd,
      c.decidedAt,
      c.subject,
      c.strategy,
      c.needsReview,
    ]),
  );
}

/** `prior-cases-2026-12-10.csv`, stable per day so a repeated export overwrites cleanly. */
export function csvFilename(prefix: string, now: Date = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  return `${prefix}-${day}.csv`;
}
