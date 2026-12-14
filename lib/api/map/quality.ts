import type { ApiExecutionQuality, ApiWindowQuality } from "@/lib/api/schemas";
import type { ExecutionQuality, WindowExecutionQuality } from "@/lib/types";

/** One case's measurement for the panel. Null when the response carried nothing to show. */
export function mapExecutionQuality(q: ApiExecutionQuality | null | undefined): ExecutionQuality | null {
  if (!q) return null;
  if (q.status === "pending") return { status: "pending" };
  return {
    status: q.status,
    source: q.source,
    endpoint: q.endpoint,
    candleTime: q.candle_time,
    knownAt: q.known_at,
    referencePrice: q.reference_price,
    fillPrice: q.fill_price,
    slippageBps: q.slippage_bps,
    slippageUsd: q.slippage_usd,
    feesUsd: q.fees_usd,
    totalCostUsd: q.total_cost_usd,
    notionalUsd: q.notional_usd,
    side: q.side,
    reason: q.reason,
  };
}

/** The window's fills and what they cost. Null when the response did not carry the block. */
export function mapWindowQuality(q: ApiWindowQuality | null | undefined): WindowExecutionQuality | null {
  if (!q) return null;
  return {
    window: q.window,
    fills: q.fills,
    measured: q.measured,
    notMeasured: q.not_measured,
    pending: q.pending,
    medianSlippageBps: q.median_slippage_bps,
    totalSlippageUsd: q.total_slippage_usd,
    totalFeesUsd: q.total_fees_usd,
    totalHiddenCostUsd: q.total_hidden_cost_usd,
  };
}
