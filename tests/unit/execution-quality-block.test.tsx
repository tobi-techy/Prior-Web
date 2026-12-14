/**
 * The panel block must print the API's numbers for a measured fill, and must never print a
 * reference price or a slippage it does not have.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExecutionQualityBlock } from "@/components/console/execution-quality";
import type { ExecutionQuality } from "@/lib/types";

const measured: ExecutionQuality = {
  status: "measured",
  source: "coingecko",
  endpoint: "/api/v3/onchain/networks/solana/tokens/{address}/ohlcv/minute",
  candleTime: "2026-12-01T10:04:00Z",
  knownAt: "2026-12-01T10:05:00Z",
  referencePrice: 201.5,
  fillPrice: 201.94,
  slippageBps: 21.8,
  slippageUsd: 0.66,
  feesUsd: 0.31,
  totalCostUsd: 0.97,
  notionalUsd: 302.91,
  side: "buy",
  reason: null,
};

const markup = (q: ExecutionQuality) => renderToStaticMarkup(ExecutionQualityBlock({ quality: q }));
const text = (q: ExecutionQuality) => markup(q).replace(/<[^>]+>/g, " ");

describe("the case panel's execution quality block", () => {
  it("prints slippage, the minute close, the fill and the total cost", () => {
    const html = markup(measured);
    const body = text(measured);
    expect(body).toContain("+21.8 bps");
    expect(body).toContain("$201.5");
    expect(body).toContain("$201.94");
    expect(body).toContain("$0.97");
    expect(body).toContain("Minute bar at");
    expect(html).toContain("Data by Coingecko API");
    expect(html).toContain("https://www.coingecko.com/en/api");
  });

  it("marks a losing fill's slippage and keeps a fill below the reference as a win", () => {
    expect(markup(measured)).toContain("text-loss");
    const better = { ...measured, slippageBps: -8.4, fillPrice: 201.33 };
    expect(markup(better)).toContain("text-win");
    expect(text(better)).toContain("−8.4 bps");
  });

  it("says why an unmeasured fill has no number, and prints no reference price", () => {
    const waiting: ExecutionQuality = {
      ...measured,
      status: "not_measured",
      source: null,
      endpoint: null,
      candleTime: null,
      referencePrice: null,
      slippageBps: null,
      slippageUsd: null,
      reason: "coingecko has no minute candle for the fill minute",
    };
    const body = text(waiting);
    expect(body).toContain("Not measured: coingecko has no minute candle for the fill minute");
    expect(body).toContain("$201.94");
    expect(body).not.toContain("bps");
    expect(body).not.toContain("$201.5");
  });

  it("shows no numbers at all while the fill waits on a candle", () => {
    const body = text({ status: "pending" });
    expect(body).toContain("Waiting for CoinGecko");
    expect(body).not.toContain("bps");
    expect(body).not.toContain("$");
  });
});
