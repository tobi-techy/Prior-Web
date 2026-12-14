"use client";

import { CoinGeckoAttribution } from "@/components/ui/coingecko-attribution";
import { usd } from "@/lib/format";
import { watDayTime } from "@/lib/time";
import type { ExecutionQuality } from "@/lib/types";

/** Signed basis points: positive is always worse for the trader. */
const bps = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)} bps`;

/** A fill price, with the digits a sub-cent token actually has. */
const price = (v: number) =>
  v >= 1
    ? `$${v.toLocaleString("en-US", { maximumFractionDigits: 4 })}`
    : `$${v.toPrecision(4).replace(/0+$/, "").replace(/\.$/, "")}`;

function Row({ label, value, title, tone }: { label: string; value: string; title?: string; tone?: "win" | "loss" }) {
  return (
    <div className="flex min-h-[34px] items-center gap-2.5 border-b border-ln" title={title}>
      <span className="text-sub">{label}</span>
      <span className={`ml-auto font-mono text-xs ${tone === "loss" ? "text-loss" : tone === "win" ? "text-win" : "text-ink"}`}>{value}</span>
    </div>
  );
}

/**
 * The Execution quality block in the case panel: what this fill cost against CoinGecko's price for
 * the minute it landed in. Every number is the API's, and a fill with no readable candle says so
 * instead of showing an estimate.
 */
export function ExecutionQualityBlock({ quality }: { quality: ExecutionQuality }) {
  if (quality.status === "pending") {
    return (
      <p className="text-xs text-sub">
        Waiting for CoinGecko&apos;s minute candle for this fill. It is measured on the next backfill pass, not estimated now.
      </p>
    );
  }
  if (quality.status === "not_measured") {
    return (
      <div>
        <p className="text-xs text-sub">
          Not measured: {quality.reason ?? "no price was readable for this minute"}. Prior stores the gap rather than an estimate.
        </p>
        {quality.fillPrice != null ? (
          <div className="mt-1.5">
            <Row label="Fill price" value={price(quality.fillPrice)} />
          </div>
        ) : null}
      </div>
    );
  }
  const slip = quality.slippageBps;
  const breakdown = [quality.slippageUsd != null ? `${usd(Math.abs(quality.slippageUsd))} slippage` : null, quality.feesUsd != null ? `${usd(quality.feesUsd)} fees` : null]
    .filter(Boolean)
    .join(" + ");
  return (
    <div>
      {slip != null ? (
        <Row
          label="Slippage"
          value={bps(slip)}
          title={`Fill price against the close of CoinGecko's candle for the fill minute. ${slip > 0 ? "Paid above" : slip < 0 ? "Paid below" : "Exactly at"} the reference.`}
          tone={slip > 0 ? "loss" : slip < 0 ? "win" : undefined}
        />
      ) : null}
      {quality.referencePrice != null ? <Row label="Minute close" value={price(quality.referencePrice)} title={quality.source ?? undefined} /> : null}
      {quality.fillPrice != null ? <Row label="Fill price" value={price(quality.fillPrice)} /> : null}
      {quality.totalCostUsd != null ? <Row label="Total cost" value={usd(quality.totalCostUsd)} title={breakdown || undefined} /> : null}
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-4 text-sub">
        {quality.candleTime ? <span title={quality.endpoint ?? undefined}>Minute bar at {watDayTime(quality.candleTime)} WAT</span> : null}
        <CoinGeckoAttribution />
      </p>
    </div>
  );
}
