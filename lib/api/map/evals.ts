import { EvalSchema, type ApiEval } from "../schemas";
import type { EvalArm, EvalReport } from "@/lib/types";

export const parseEval = (json: unknown) => EvalSchema.parse(json);

const LABEL: Record<string, string> = {
  no_memory: "No memory",
  raw_notes: "Raw notes",
  rules_no_checkback: "Rules without check-back",
  prior: "Prior",
  shuffled: "Shuffled notes",
};

const n = (m: Record<string, number | null>, k: string) => (typeof m[k] === "number" ? (m[k] as number) : null);

function arm(name: string, m: Record<string, number | null>): EvalArm {
  const win = n(m, "win_rate");
  return {
    name,
    label: LABEL[name] ?? name,
    cases: n(m, "cases"),
    skips: n(m, "skip_count"),
    winRatePct: win == null ? null : win * 100,
    meanExcessPct: n(m, "mean_excess_when_proceed"),
    totalExcessPct: n(m, "total_excess_pct"),
    lossesAvoidedPct: n(m, "losses_avoided_pct"),
    goodTradesMissed: n(m, "good_trades_missed_count"),
    rugsAvoided: n(m, "rugs_avoided"),
    scamsAvoided: n(m, "scams_avoided"),
    runnersMissed: n(m, "runners_missed"),
    liftPct: n(m, "prior_minus_no_memory_pct"),
    ciLow: n(m, "ci_low"),
    ciHigh: n(m, "ci_high"),
  };
}

function holdoutArms(holdout: ApiEval["holdout"]): EvalArm[] {
  if (Array.isArray(holdout)) return holdout.map((row) => arm(row.name, row.metrics));
  return Object.entries(holdout).map(([name, metrics]) => arm(name, metrics));
}

/** Evals screen from GET /v1/evals/published, or /v1/evals/latest when no published comparison exists. */
export function mapEval(e: ApiEval): EvalReport {
  return {
    id: e.id,
    dataset: e.dataset ?? "—",
    mode: e.mode ?? "—",
    knownAt: e.known_at,
    arms: e.arms.map((a) => arm(a.name, a.metrics)),
    holdout: holdoutArms(e.holdout),
    deltas: Object.entries(e.deltas).map(([name, d]) => ({ name: name.replace(/_/g, " "), meanExcessPct: d.mean_excess_pct ?? null, ciLow: d.ci_low ?? null, ciHigh: d.ci_high ?? null })),
    disagreements: e.disagreements.length,
    synthetic: e.synthetic,
    benchmark: e.benchmark ?? null,
    note: e.note ?? null,
    separatesArms: e.separates_arms ?? null,
  };
}
