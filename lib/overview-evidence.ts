/**
 * What the Overview may claim about Prior's effect, from the latest eval report.
 *
 * Kept pure and separate from the UI so the wording is testable: the point is that a dashboard
 * should not say "it works" unless the paired delta's interval clears zero, and should say which
 * slice it is talking about. Held-out arms win over the full run whenever the API sends them.
 */
import { signedPct } from "./api/map/common";
import type { EvalArm, EvalReport } from "./types";

export type EvidenceVerdict = "beat" | "trailed" | "inconclusive" | "unpaired" | "none";

export interface EvidenceSummary {
  verdict: EvidenceVerdict;
  /** Which slice the arm means come from. */
  scope: "holdout" | "all";
  cases: number | null;
  priorMean: number | null;
  baselineLabel: string | null;
  baselineMean: number | null;
  /** The paired delta and its 95% interval, when the API reports one. */
  delta: { mean: number | null; ciLow: number | null; ciHigh: number | null } | null;
}

const isPrior = (a: EvalArm) => a.name === "prior" || /^prior$/i.test(a.label.trim());
const isBaseline = (a: EvalArm) => a.name === "no_memory" || /no (memory|notebook)/i.test(a.label);

const EMPTY: EvidenceSummary = {
  verdict: "none",
  scope: "holdout",
  cases: null,
  priorMean: null,
  baselineLabel: null,
  baselineMean: null,
  delta: null,
};

/** The evals' own verdict, with no rounding up: an interval that straddles zero is inconclusive. */
export function summariseEvidence(report: EvalReport | null): EvidenceSummary {
  if (!report) return EMPTY;

  const scope: EvidenceSummary["scope"] = report.holdout.length ? "holdout" : "all";
  const arms = scope === "holdout" ? report.holdout : report.arms;
  const prior = arms.find(isPrior) ?? null;
  const baseline = arms.find(isBaseline) ?? null;

  const paired =
    report.deltas.find((d) => d.name.includes("prior") && d.name.includes("no memory")) ??
    report.deltas.find((d) => d.meanExcessPct != null) ??
    null;
  const delta = paired ? { mean: paired.meanExcessPct, ciLow: paired.ciLow, ciHigh: paired.ciHigh } : null;

  if (!prior && !delta) return { ...EMPTY, scope, cases: null };

  let verdict: EvidenceVerdict = "unpaired";
  if (delta) {
    if (delta.ciLow != null && delta.ciLow > 0) verdict = "beat";
    else if (delta.ciHigh != null && delta.ciHigh < 0) verdict = "trailed";
    else verdict = "inconclusive";
  }

  return {
    verdict,
    scope,
    cases: prior?.cases ?? null,
    priorMean: prior?.meanExcessPct ?? null,
    baselineLabel: baseline?.label ?? null,
    baselineMean: baseline?.meanExcessPct ?? null,
    delta,
  };
}

const interval = (d: EvidenceSummary["delta"]): string =>
  d && d.ciLow != null && d.ciHigh != null ? ` (95% interval ${signedPct(d.ciLow, 2)} to ${signedPct(d.ciHigh, 2)})` : "";

/**
 * One sentence a person can read without a statistics footnote. "Inconclusive" is a first-class
 * outcome, not a failure to be smoothed over.
 */
export function evidenceSentence(e: EvidenceSummary): string {
  if (e.verdict === "none") return "No walk-forward eval has run yet, so there is no out-of-sample evidence to show.";

  const baseline = e.baselineLabel ?? "no memory";
  if (e.verdict === "unpaired") {
    if (e.priorMean == null) return "The latest eval reports no comparable arm for Prior yet.";
    if (e.baselineMean == null) return `Prior averaged ${signedPct(e.priorMean, 2)} per trade; the eval reports no no-memory arm to compare.`;
    return `Prior averaged ${signedPct(e.priorMean, 2)} vs ${baseline} ${signedPct(e.baselineMean, 2)} per trade. The eval reports no paired interval, so this is not yet a proven difference.`;
  }

  const mean = e.delta?.mean ?? null;
  if (mean == null) return "The latest eval reports no paired delta for Prior.";
  if (e.verdict === "beat") return `Prior beat ${baseline} by ${signedPct(mean, 2)} per paired trade${interval(e.delta)}.`;
  if (e.verdict === "trailed") return `Prior trailed ${baseline} by ${signedPct(mean, 2)} per paired trade${interval(e.delta)}.`;
  return `Prior and ${baseline} are not distinguishable yet: ${signedPct(mean, 2)} per paired trade${interval(e.delta)}.`;
}
