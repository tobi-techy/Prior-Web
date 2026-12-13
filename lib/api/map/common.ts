import type { ApiCase, ApiCaseSummary } from "../schemas";
import type { Decision, Outcome } from "@/lib/types";

/** Coins with a bundled avatar in /public/coins. Anything else renders a lettered disc. */
export const COIN_IMAGES = new Set(["bome", "bonk", "fartcoin", "goat", "mew", "moodeng", "pnut", "popcat", "wif"]);

/** Coin avatar key from an instrument symbol ("$FARTCOIN" -> "fartcoin"). */
export const coinKey = (symbol: string) => symbol.replace(/^\$/, "").toLowerCase();

const DECISIONS: Record<string, Decision> = {
  buy: "Buy",
  sell: "Sell",
  skip: "Skip",
  bet_yes: "Bet yes",
  bet_no: "Bet no",
  open_long: "Long",
  open_short: "Short",
  close: "Close",
};
export const decisionOf = (action: string): Decision => DECISIONS[action] ?? "Buy";

const OUTCOMES: Record<string, Outcome> = {
  win: "Win",
  loss: "Loss",
  flat: "Flat",
  dump_avoided: "Dump avoided",
  runner_missed: "Runner missed",
  rug: "Rug",
  resolved_yes: "Resolved yes",
  resolved_no: "Resolved no",
};

/**
 * A case outcome, from a full case (excess return sits under `attribution`) or from a
 * /v1/cases?fields=summary row (excess return sits at the top level).
 */
export type CaseOutcome = ApiCase["outcome"] | ApiCaseSummary["outcome"] & { brier?: number };

/** The settled outcome of a case, or null while it is still checking back. */
export function settledOutcome(c: { outcome: CaseOutcome }) {
  const o = c.outcome;
  if (!o || o.status === "pending" || !("label" in o)) return null;
  return o;
}

/** The API's excess return over its own benchmark, wherever the case shape carries it. */
export const excessReturnOf = (o: NonNullable<ReturnType<typeof settledOutcome>>): number | null =>
  "excess_return_pct" in o ? (o.excess_return_pct ?? null) : (o.attribution?.excess_return_pct ?? null);

/** The API's benchmark return for the same window, wherever the case shape carries it. */
export const benchmarkReturnOf = (o: NonNullable<ReturnType<typeof settledOutcome>>): number | null =>
  "attribution" in o ? (o.attribution?.benchmark_return_pct ?? null) : (o.benchmark_return_pct ?? null);

/** The outcome a settled label names, for rows that carry only the label (similar neighbours). */
export const outcomeFromLabel = (label: string | null): Outcome => (label ? (OUTCOMES[label] ?? "Flat") : "Checking back");

export const outcomeOf = (c: { outcome: CaseOutcome }): Outcome => {
  const o = settledOutcome(c);
  return o ? (OUTCOMES[o.label] ?? "Flat") : "Checking back";
};

/**
 * Dollar result of a settled case. The API's pnl_usd when present; otherwise the position size times
 * the API's pnl_pct (replay cases carry pnl_pct and a quote size, not pnl_usd). Null when neither exists.
 */
export function pnlUsdOf(c: { outcome: CaseOutcome; size: { quote_amount: number } | null }): number | null {
  const o = settledOutcome(c);
  if (!o) return null;
  const cf = o.label === "dump_avoided" || o.label === "runner_missed";
  if (cf && o.counterfactual_pnl_usd != null) return round2(o.counterfactual_pnl_usd);
  if (o.pnl_usd != null) return round2(o.pnl_usd);
  if (o.pnl_pct != null && c.size?.quote_amount != null) return round2((o.pnl_pct / 100) * c.size.quote_amount);
  return null;
}

export const round2 = (v: number) => Math.round(v * 100) / 100;

/** "+1.9%" / "−0.4%" with a true minus. */
export function signedPct(v: number | null | undefined, digits = 1): string {
  if (v == null || Number.isNaN(v)) return "—";
  const s = Math.abs(v).toFixed(digits);
  return v < 0 ? `−${s}%` : `+${s}%`;
}

/** "$1,140" / "−$18" / "+$4.20" */
export function money(v: number | null | undefined, opts: { sign?: boolean; digits?: number } = {}): string {
  if (v == null || Number.isNaN(v)) return "—";
  const digits = opts.digits ?? (Math.abs(v) < 100 && v % 1 !== 0 ? 2 : 0);
  const abs = `$${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  if (v < 0) return `−${abs}`;
  return opts.sign ? `+${abs}` : abs;
}

export const count = (v: number) => v.toLocaleString("en-US");

/** Plain words for a fact key from a snapshot ("market_cap_usd" -> "Market cap (USD)"). */
export function factLabel(key: string): string {
  const known: Record<string, string> = {
    market_cap_usd: "Market cap",
    volume_usd: "Volume (hourly bucket)",
    price_usd: "Price",
    history_points_7d: "Price points, last 7 days",
    return_1h_pct: "Return, last hour",
    return_24h_pct: "Return, last 24h",
    return_7d_pct: "Return, last 7 days",
    sol_price_usd: "SOL price",
    sol_return_24h_pct: "SOL return, last 24h",
    top10_holders_pct: "Top 10 holders' share",
    implied_probability: "Implied probability",
  };
  return known[key] ?? key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** Formats a fact value by its key's unit. */
export function factValue(key: string, v: unknown): string {
  if (typeof v !== "number") return v == null ? "—" : String(v);
  if (key.endsWith("_pct")) return signedPct(v, 2);
  if (key === "price_usd") return v < 0.01 ? `$${v.toPrecision(3)}` : money(v, { digits: 4 });
  if (key.endsWith("_usd")) return compactUsd(v);
  return v.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

export function compactUsd(v: number): string {
  const a = Math.abs(v);
  const s = a >= 1e9 ? `${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}k` : a.toFixed(2);
  return `${v < 0 ? "−" : ""}$${s}`;
}

/** A rule condition as one plain line: "market_cap_usd >= 3,178,230". */
export function conditionText(condition: Record<string, unknown>): string {
  const parts = (condition.all ?? condition.any) as { fact?: string; op?: string; value?: unknown }[] | undefined;
  if (!Array.isArray(parts)) return JSON.stringify(condition);
  const join = condition.all ? " and " : " or ";
  return parts.map((p) => `${p.fact} ${p.op} ${typeof p.value === "number" ? p.value.toLocaleString("en-US", { maximumFractionDigits: 4 }) : String(p.value)}`).join(join);
}

/** Conditions as [fact, op, value] for input-vs-limit checks. */
export function conditionParts(condition: Record<string, unknown>): { fact: string; op: string; value: number }[] {
  const parts = (condition.all ?? condition.any) as { fact?: string; op?: string; value?: unknown }[] | undefined;
  if (!Array.isArray(parts)) return [];
  return parts.filter((p): p is { fact: string; op: string; value: number } => typeof p.fact === "string" && typeof p.op === "string" && typeof p.value === "number");
}

export function compare(v: number, op: string, limit: number): boolean {
  switch (op) {
    case ">":
      return v > limit;
    case ">=":
      return v >= limit;
    case "<":
      return v < limit;
    case "<=":
      return v <= limit;
    case "==":
      return v === limit;
    default:
      return false;
  }
}
