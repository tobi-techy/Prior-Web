import { describe, expect, it } from "vitest";
import { clampDeadline, compactRecall, degradedRecall, RECALL_DEFAULT_DEADLINE_MS, RECALL_MAX_DEADLINE_MS } from "@/lib/recall-contract";
import type { ApiRecall } from "@/lib/api/schemas";

const api = (over: Partial<ApiRecall> = {}): ApiRecall => ({
  trace_id: "tr_1",
  as_of: "2026-12-10T09:00:00Z",
  decision_hint: "buy",
  size_multiplier: 0.5,
  rules: [{ id: "v1", handle: "R-04", version: 1, kind: "rule", condition: {}, scope: "agent", effect: { type: "skip", value: null }, text: "Skip thin launches", matched: true, known_at: "2026-12-01T00:00:00Z", subject_id: null }],
  playbooks: [],
  similar_cases: [
    { case_id: "c_1", symbol: "MOODENG", similarity: 0.92, action: "skip", label: "dump_avoided", excess_return_pct: -31.2 },
    { nonsense: true },
  ],
  retrieved: [],
  max_known_at: "2026-12-10T08:59:00Z",
  degraded: false,
  ...over,
});

describe("clampDeadline", () => {
  it("defaults when missing or not a number", () => {
    expect(clampDeadline(undefined)).toBe(RECALL_DEFAULT_DEADLINE_MS);
    expect(clampDeadline("90")).toBe(RECALL_DEFAULT_DEADLINE_MS);
    expect(clampDeadline(Number.NaN)).toBe(RECALL_DEFAULT_DEADLINE_MS);
  });

  it("clamps to a workable range instead of trusting the caller", () => {
    expect(clampDeadline(1)).toBe(25);
    expect(clampDeadline(90)).toBe(90);
    expect(clampDeadline(60_000)).toBe(RECALL_MAX_DEADLINE_MS);
  });
});

describe("compactRecall", () => {
  it("returns only what a decision loop can use", () => {
    const a = compactRecall(api(), 42, 31);
    expect(a.elapsedMs).toBe(42);
    expect(a.upstreamMs).toBe(31);
    expect(a.degraded).toBe(false);
    expect(a.rules[0]).toMatchObject({ handle: "R-04", effect: "skip", matched: true });
    expect(a.similar).toHaveLength(1);
    expect(a.similar[0]).toMatchObject({ caseId: "c_1", symbol: "MOODENG", similarity: 0.92, excessPct: -31.2 });
  });

  it("drops malformed neighbours instead of throwing mid-trade", () => {
    const a = compactRecall(api({ similar_cases: [{ nonsense: true }, null, "x"] }), 1, 1);
    expect(a.similar).toEqual([]);
  });

  it("carries the API's own degraded flag", () => {
    expect(compactRecall(api({ degraded: true }), 1, 1).degraded).toBe(true);
  });
});

describe("degradedRecall", () => {
  it("is an explicit, actionable empty answer", () => {
    const a = degradedRecall("deadline", 150);
    expect(a).toMatchObject({ degraded: true, reason: "deadline", rules: [], similar: [], elapsedMs: 150 });
  });
});
