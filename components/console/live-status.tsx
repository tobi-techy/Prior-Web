"use client";

import { useHealth } from "@/lib/hooks/data";
import { relative, watLong } from "@/lib/time";

/**
 * Top-bar Live indicator from GET /health: API reachable, worker alive, last worker cycle.
 * Polls every 30s through SWR and stops while the tab is hidden.
 */
export function LiveStatus() {
  const { data: h, error } = useHealth();
  const state = error ? "down" : !h ? "pending" : h.workerAlive ? "ok" : "stale";
  const label = state === "down" ? "API down" : state === "pending" ? "Live" : state === "ok" ? "Live" : h?.workerAlive === null ? "Live · worker not seen" : "Live · worker stale";
  const title =
    state === "down"
      ? (error ?? "The Prior API did not answer.")
      : h
        ? `API ok. Worker ${h.workerAlive ? "alive" : h.workerAlive === null ? "has not reported" : "stale"}${h.lastCycleAt ? `, last cycle ${watLong(h.lastCycleAt)}` : ""}. ${h.casesRecorded} cases, ${h.casesSettled} settled${h.failed ? `, ${h.failed} check-back failed last cycle` : ""}.`
        : "Checking the Prior API…";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-sub" title={title} role="status" aria-label={title} data-testid="live-status">
      <i className={`live-dot ${state === "ok" ? "is-ok" : state === "pending" ? "" : "is-warn"}`} />
      <span className="font-medium text-ink">{label}</span>
      {h?.lastCycleAt ? <span className="max-[1100px]:hidden">· cycle {relative(h.lastCycleAt, Date.now())}</span> : null}
    </span>
  );
}
