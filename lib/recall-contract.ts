/**
 * The agent-facing recall contract.
 *
 * A trading loop cannot wait on a dashboard. Recall gets a wall-clock deadline; if the memory
 * service is slow, the loop still needs an answer inside its own budget, so it gets an explicit
 * empty one (`degraded: true`) rather than a stalled request or a silent timeout.
 */
import type { ApiRecall } from "./api/schemas";

/** Enough for a warm recall over a local database; still inside a trading loop's budget. */
export const RECALL_DEFAULT_DEADLINE_MS = 150;
/** Beyond this the caller is really asking for the console's slower read path. */
export const RECALL_MAX_DEADLINE_MS = 1_000;

export function clampDeadline(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : RECALL_DEFAULT_DEADLINE_MS;
  return Math.min(RECALL_MAX_DEADLINE_MS, Math.max(25, n));
}

export interface RecallRuleHit {
  id: string;
  handle: string;
  text: string;
  effect: string;
  matched: boolean | null;
}

export interface RecallNeighbour {
  caseId: string;
  symbol: string;
  similarity: number | null;
  action: string;
  label: string | null;
  excessPct: number | null;
}

export interface RecallAnswer {
  traceId: string | null;
  asOf: string | null;
  rules: RecallRuleHit[];
  similar: RecallNeighbour[];
  degraded: boolean;
  /** Why the answer is empty, when it is. Never a stack trace or an upstream message dump. */
  reason?: string;
  elapsedMs: number;
  upstreamMs: number | null;
}

const record = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

const effectText = (effect: { type: string; value: number | null }): string =>
  effect.value == null ? effect.type.replace(/_/g, " ") : `${effect.type.replace(/_/g, " ")} ${effect.value}`;

/**
 * Shrinks the API's recall payload to what a decision loop can use and nothing more.
 * `similar_cases` is still untyped upstream, so every field is read defensively: an unexpected
 * shape becomes a null, never a crash inside a trade.
 */
export function compactRecall(api: ApiRecall, elapsedMs: number, upstreamMs: number | null): RecallAnswer {
  const similar: RecallNeighbour[] = [];
  for (const raw of api.similar_cases) {
    const r = record(raw);
    if (!r) continue;
    const caseId = str(r.case_id) ?? str(r.caseId);
    if (!caseId) continue;
    similar.push({
      caseId,
      symbol: str(r.symbol) ?? "—",
      similarity: numOrNull(r.similarity),
      action: str(r.action) ?? "—",
      label: str(r.label),
      excessPct: numOrNull(r.excess_return_pct) ?? numOrNull(r.excessReturnPct),
    });
  }

  return {
    traceId: api.trace_id ?? null,
    asOf: api.as_of ?? null,
    rules: api.rules.map((r) => ({
      id: r.id,
      handle: r.handle,
      text: r.text,
      effect: effectText(r.effect),
      matched: r.matched ?? null,
    })),
    similar,
    degraded: Boolean(api.degraded),
    elapsedMs,
    upstreamMs,
  };
}

/** The answer a decision loop can act on when memory did not answer in time: no rules, no neighbours. */
export function degradedRecall(reason: string, elapsedMs: number): RecallAnswer {
  return { traceId: null, asOf: null, rules: [], similar: [], degraded: true, reason, elapsedMs, upstreamMs: null };
}
