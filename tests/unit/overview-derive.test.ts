import { describe, expect, it } from "vitest";
import { axisTicks, buildModel, layoutBars, toTimelineCase, type CheckInfo } from "@/lib/overview/derive";
import { OVERVIEW_SAMPLE_CASES, SAMPLE_NOW } from "@/lib/data/overview-sample";
import type { Case } from "@/lib/types";

const NOW = Date.parse("2026-12-07T08:00:00Z");
const H = 3_600_000;

function c(id: string, hoursAgo: number, over: Partial<Case>): Case {
  return {
    id,
    coin: "wif",
    token: "WIF",
    subject: "w",
    strategy: "launch",
    decision: "Buy",
    outcome: "Win",
    pnlUsd: 10,
    counterfactual: false,
    sizeUsd: 50,
    seenAt: "",
    decidedAt: new Date(NOW - hoursAgo * H).toISOString(),
    needsReview: false,
    state: "settled",
    ...over,
  };
}
const check = (dueHoursFromNow: number): CheckInfo => ({ id: "cb", dueMs: NOW + dueHoursFromNow * H, checkedMs: null, handle: "R-14", plain: null, horizon: "6h" });

const rows = [
  c("a", 1, { decision: "Skip", outcome: "Dump avoided", pnlUsd: -80, counterfactual: true }),
  c("b", 2, { decision: "Skip", outcome: "Runner missed", pnlUsd: 30, counterfactual: true }),
  c("c", 3, { outcome: "Loss", pnlUsd: -12 }),
  c("d", 4, {}),
  c("e", 5, { decision: "Skip", outcome: "Checking back", pnlUsd: null, state: "checking_back" }),
  c("old", 30, {}),
].map((x) => toTimelineCase(x, x.id === "e" ? check(0.5) : null)!);

describe("overview model", () => {
  it("buckets the window's cases and counts what the skips did", () => {
    const m = buildModel(rows, "24h", NOW);
    expect(m.cases.map((x) => x.id)).toEqual(["e", "d", "c", "b", "a"]);
    expect(m.counts).toEqual({ win: 1, loss: 1, skip: 2, pending: 1 });
    expect(m.skipped).toBe(3);
    expect(m.taken).toBe(2);
    expect(m.avoided).toBe(1);
    expect(m.missed).toBe(1);
    expect(m.avoidedUsd).toBe(80);
    expect(m.winRate).toBe(50);
    expect(m.nextCheckMin).toBe(30);
    expect(m.complete).toBe(true);
  });

  it("says when a full API page may not reach the window start", () => {
    expect(buildModel(rows.slice(0, 5), "7d", NOW, true).complete).toBe(false);
    expect(buildModel(rows, "24h", NOW, true).complete).toBe(true);
  });

  it("keeps every bar inside the track and gives each decision a bar", () => {
    const m = buildModel(rows, "24h", NOW);
    const bars = layoutBars(m, 600, NOW + 2 * H);
    expect(bars.filter((b) => b.lane === "decision")).toHaveLength(5);
    for (const b of bars) {
      expect(b.x0).toBeGreaterThanOrEqual(0);
      expect(b.x1).toBeLessThanOrEqual(1.0001);
      expect(b.track).toBeLessThan(2);
    }
    // Skips never reach the execution lane.
    expect(bars.some((b) => b.lane === "execution" && ["a", "b", "e"].includes(b.caseId))).toBe(false);
  });

  it("ticks on round WAT hours for 24h", () => {
    const t = axisTicks("24h", NOW - 24 * H, NOW + H);
    expect(t.length).toBeGreaterThan(2);
    for (const x of t) expect(Number(x.label.slice(0, 2)) % 4).toBe(0);
  });

  it("sample history is varied and has cases in every range", () => {
    const all = OVERVIEW_SAMPLE_CASES.map((x) => toTimelineCase(x, null)!).filter(Boolean);
    const day = buildModel(all, "24h", SAMPLE_NOW);
    const month = buildModel(all, "30d", SAMPLE_NOW);
    expect(day.cases.length).toBeGreaterThan(3);
    expect(month.cases.length).toBeGreaterThan(80);
    expect(month.counts.win && month.counts.loss && month.counts.skip).toBeTruthy();
  });
});
