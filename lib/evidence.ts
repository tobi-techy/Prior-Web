/** Plain words for how strong a rule's evidence is, from its false discovery rate. */
export function evidenceWords(fdr: number): { label: string; tone: "strong" | "good" | "early" | "weak" } {
  if (fdr < 0.05) return { label: "Strong evidence", tone: "strong" };
  if (fdr < 0.15) return { label: "Good evidence", tone: "good" };
  if (fdr < 0.25) return { label: "Early evidence", tone: "early" };
  return { label: "Weak evidence", tone: "weak" };
}

/** "−$35", "+$412" with a real minus sign. */
export const usd = (n: number, sign = true) => `${n < 0 ? "−" : sign && n > 0 ? "+" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
/** "+4.8%", "−13.6%" */
export const pctS = (n: number, dp = 1) => `${n < 0 ? "−" : n > 0 ? "+" : ""}${Math.abs(n).toFixed(dp)}%`;
/** A token or SOL price, sized to its magnitude: "$142.33", "$1.230", "$0.00001230". */
export const price = (n: number | null) => (n == null ? "—" : n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(3)}`);
