/**
 * Per-rule money, after costs.
 *
 * The rule's own `stats.saved_usd` is a counterfactual: what a skipped trade would have lost.
 * Neither side of it is cash. This turns settled cases into realised P&L and subtracts the fees the
 * execution record reports, so a rule's "net effect" is a number a trader would recognise.
 */
export interface RuleNetInput {
  ruleId: string;
  /** The decision the rule produced. */
  action: string;
  /** `dump_avoided` / `runner_missed` are counterfactuals, not realised trades. */
  counterfactual: boolean;
  pnlUsd: number | null;
  /** Execution fees, when the API reports an execution record for the case. */
  feeUsd: number | null;
}

export interface RuleNet {
  ruleId: string;
  /** Cases attributed to the rule in the window. */
  cases: number;
  /** Cases with a settled P&L. */
  settled: number;
  /** Realised P&L over taken trades, before fees. */
  realisedUsd: number;
  feesUsd: number;
  /** realisedUsd minus feesUsd. The only figure here that is money. */
  netUsd: number;
  /** What skipped trades would have lost. Reported separately so it is never added to net. */
  counterfactualUsd: number;
  /** Taken trades with a P&L but no fee record: their net is a lower bound, and we say so. */
  missingFees: number;
}

export function aggregateRuleNet(rows: RuleNetInput[]): Record<string, RuleNet> {
  const out: Record<string, RuleNet> = {};
  for (const row of rows) {
    const r =
      out[row.ruleId] ??
      (out[row.ruleId] = { ruleId: row.ruleId, cases: 0, settled: 0, realisedUsd: 0, feesUsd: 0, netUsd: 0, counterfactualUsd: 0, missingFees: 0 });
    r.cases += 1;
    if (row.pnlUsd == null) continue;
    r.settled += 1;
    if (row.counterfactual) {
      r.counterfactualUsd += Math.abs(row.pnlUsd);
      continue;
    }
    r.realisedUsd += row.pnlUsd;
    if (row.feeUsd == null) r.missingFees += 1;
    else r.feesUsd += row.feeUsd;
  }
  for (const r of Object.values(out)) {
    r.realisedUsd = round2(r.realisedUsd);
    r.feesUsd = round2(r.feesUsd);
    r.counterfactualUsd = round2(r.counterfactualUsd);
    r.netUsd = round2(r.realisedUsd - r.feesUsd);
  }
  return out;
}

/** Fees are cents; floating point is not. */
const round2 = (n: number) => Math.round(n * 100) / 100;
