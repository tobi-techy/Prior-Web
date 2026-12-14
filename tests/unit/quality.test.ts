import { describe, expect, it } from "vitest";
import { mapCaseDetail, parseCasePage, parseReplay } from "@/lib/api/map/cases";
import { mapOverview, parseOverview } from "@/lib/api/map/overview";
import { parseRulePage, ruleIndex } from "@/lib/api/map/rules";
import { mapExecutionQuality, mapWindowQuality } from "@/lib/api/map/quality";
import { fixture } from "./fixtures";

const measured = {
  status: "measured" as const,
  case_id: "case_1",
  execution_version: 1,
  version: 2,
  known_at: "2026-12-01T10:05:00Z",
  source: "coingecko",
  endpoint: "/api/v3/onchain/networks/solana/tokens/{address}/ohlcv/minute",
  candle_time: "2026-12-01T10:04:00Z",
  reference_price: 201.5,
  fill_price: 201.94,
  fill_at: "2026-12-01T10:05:00Z",
  side: "buy" as const,
  qty: 1.5,
  notional_usd: 302.91,
  slippage_bps: 21.8,
  slippage_usd: 0.66,
  fees_usd: 0.31,
  total_cost_usd: 0.97,
  reason: null,
};

const waiting = {
  status: "not_measured" as const,
  case_id: "case_2",
  execution_version: 1,
  version: 1,
  known_at: "2026-12-01T10:00:00Z",
  source: null,
  endpoint: null,
  candle_time: null,
  reference_price: null,
  fill_price: 201.94,
  fill_at: "2026-12-01T10:00:00Z",
  side: "buy" as const,
  qty: 1.5,
  notional_usd: 302.91,
  slippage_bps: null,
  slippage_usd: null,
  fees_usd: 0.31,
  total_cost_usd: 0.31,
  reason: "coingecko has no minute candle for the fill minute",
};

describe("execution quality mappers", () => {
  it("keeps the measurement, its source and the candle it came from", () => {
    expect(mapExecutionQuality(measured)).toEqual({
      status: "measured",
      source: "coingecko",
      endpoint: measured.endpoint,
      candleTime: measured.candle_time,
      knownAt: measured.known_at,
      referencePrice: 201.5,
      fillPrice: 201.94,
      slippageBps: 21.8,
      slippageUsd: 0.66,
      feesUsd: 0.31,
      totalCostUsd: 0.97,
      notionalUsd: 302.91,
      side: "buy",
      reason: null,
    });
  });

  it("carries the reason an unmeasured fill gives, with no invented price", () => {
    const q = mapExecutionQuality(waiting);
    expect(q).toMatchObject({ status: "not_measured", reason: waiting.reason, referencePrice: null, slippageBps: null });
  });

  it("reads a pending fill as pending and nothing as nothing", () => {
    expect(mapExecutionQuality({ status: "pending" })).toEqual({ status: "pending" });
    expect(mapExecutionQuality(null)).toBeNull();
    expect(mapExecutionQuality(undefined)).toBeNull();
  });

  it("maps the window summary without inventing a median for unmeasured fills", () => {
    expect(
      mapWindowQuality({
        window: "7d",
        fills: 4,
        measured: 1,
        not_measured: 3,
        pending: 0,
        median_slippage_bps: null,
        total_slippage_usd: 0.66,
        total_fees_usd: 1.24,
        total_hidden_cost_usd: 1.9,
      }),
    ).toEqual({ window: "7d", fills: 4, measured: 1, notMeasured: 3, pending: 0, medianSlippageBps: null, totalSlippageUsd: 0.66, totalFeesUsd: 1.24, totalHiddenCostUsd: 1.9 });
    expect(mapWindowQuality(null)).toBeNull();
  });
});

describe("the block reaches the case panel and the overview", () => {
  const base = parseCasePage(fixture("cases")).items[0]!;
  const index = ruleIndex(parseRulePage(fixture("rules")).items);

  it("a case response carrying execution_quality keeps it through the schema and the mapper", () => {
    const page = parseCasePage({ items: [{ ...base, execution_quality: measured }], next_cursor: null });
    const detail = mapCaseDetail({ ...page.items[0]!, replay: parseReplay(fixture("replay")) }, index, null, null);
    expect(detail.executionQuality).toMatchObject({ status: "measured", slippageBps: 21.8, candleTime: measured.candle_time });
  });

  it("a case with nothing measured stays empty rather than showing numbers", () => {
    const detail = mapCaseDetail({ ...base, replay: parseReplay(fixture("replay")) }, index, null, null);
    expect(detail.executionQuality).toBeNull();
    const pending = parseCasePage({ items: [{ ...base, execution_quality: { status: "pending" } }], next_cursor: null }).items[0]!;
    expect(mapCaseDetail({ ...pending, replay: parseReplay(fixture("replay")) }, index, null, null).executionQuality).toEqual({ status: "pending" });
  });

  it("the overview's execution_quality block maps, and its absence stays absent", () => {
    const summary = { window: "7d", fills: 2, measured: 2, not_measured: 0, pending: 0, median_slippage_bps: 12.5, total_slippage_usd: 0.4, total_fees_usd: 0.6, total_hidden_cost_usd: 1 };
    const raw = fixture("overview") as Record<string, unknown>;
    expect(mapOverview(parseOverview({ ...raw, execution_quality: summary })).executionQuality).toMatchObject({ fills: 2, medianSlippageBps: 12.5, totalHiddenCostUsd: 1 });
    expect(mapOverview(parseOverview(raw)).executionQuality).toBeNull();
  });
});
