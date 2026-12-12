import { EvalRunPageSchema, UsageSummarySchema, type ApiEvalRun, type ApiUsageSummary } from "../schemas";
import { apiTimeMs } from "@/lib/time";
import type { EvalRunRow, UsageSummary } from "@/lib/types";

export const parseUsageSummary = (json: unknown) => UsageSummarySchema.parse(json);
export const parseEvalRunPage = (json: unknown) => EvalRunPageSchema.parse(json);

const iso = (v: string) => {
  const ms = apiTimeMs(v);
  return Number.isNaN(ms) ? v : new Date(ms).toISOString();
};

/** GET /v1/usage/summary: this month's cases against the plan. A plan without a cap gives null limits. */
export function mapUsageSummary(s: ApiUsageSummary): UsageSummary {
  return {
    planName: s.plan?.name ?? null,
    casesUsed: s.used.cases,
    casesLimit: s.plan?.cases_per_month ?? null,
    recalls: s.used.recalls ?? 0,
    activeRules: s.used.active_rules ?? 0,
    callsToday: s.used.calls_today,
    callsLimit: s.plan?.calls_per_day ?? null,
    errorsToday: s.used.errors_today,
    resetsAt: iso(s.resets_at),
  };
}

/** One row of GET /v1/evals: a past walk-forward run and its paired Prior minus no-memory delta. */
export function mapEvalRun(r: ApiEvalRun): EvalRunRow {
  return {
    id: r.id,
    dataset: r.dataset,
    mode: r.mode,
    knownAt: iso(r.known_at),
    cases: r.cases,
    deltaPct: r.prior_minus_no_memory_pct ?? null,
    ciLow: r.ci_low ?? null,
    ciHigh: r.ci_high ?? null,
  };
}
