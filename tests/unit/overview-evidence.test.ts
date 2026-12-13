import { describe, expect, it } from "vitest";
import { evidenceSentence, summariseEvidence } from "@/lib/overview-evidence";
import type { EvalArm, EvalReport } from "@/lib/types";

const arm = (name: string, label: string, meanExcessPct: number | null, cases: number | null = 400): EvalArm => ({
  name,
  label,
  cases,
  skips: null,
  winRatePct: 50,
  meanExcessPct,
  totalExcessPct: null,
  lossesAvoidedPct: null,
  goodTradesMissed: null,
  rugsAvoided: null,
  scamsAvoided: null,
  runnersMissed: null,
  liftPct: null,
  ciLow: null,
  ciHigh: null,
});

const report = (over: Partial<EvalReport> = {}): EvalReport => ({
  id: "ev_1",
  dataset: "launches",
  mode: "walk_forward",
  knownAt: "2026-12-02T09:00:00Z",
  arms: [arm("prior", "Prior", 3.2), arm("no_memory", "No memory", 0.4)],
  holdout: [],
  deltas: [],
  disagreements: 0,
  synthetic: false,
  benchmark: null,
  note: null,
  separatesArms: null,
  ...over,
});

describe("summariseEvidence", () => {
  it("returns nothing to claim when there is no report", () => {
    expect(summariseEvidence(null).verdict).toBe("none");
    expect(evidenceSentence(summariseEvidence(null))).toMatch(/no walk-forward eval/i);
  });

  it("prefers the held-out slice over the full run", () => {
    const s = summariseEvidence(report({ holdout: [arm("prior", "Prior", 4.1, 220), arm("no_memory", "No memory", 0.6, 220)] }));
    expect(s.scope).toBe("holdout");
    expect(s.priorMean).toBe(4.1);
    expect(s.baselineMean).toBe(0.6);
    expect(s.cases).toBe(220);
  });

  it("calls it a win only when the interval clears zero", () => {
    const s = summariseEvidence(report({ deltas: [{ name: "prior minus no memory", meanExcessPct: 2.8, ciLow: 0.9, ciHigh: 4.7 }] }));
    expect(s.verdict).toBe("beat");
    expect(evidenceSentence(s)).toContain("beat No memory by +2.80%");
    expect(evidenceSentence(s)).toContain("95% interval");
  });

  it("calls it a loss when the interval is entirely below zero", () => {
    const s = summariseEvidence(report({ deltas: [{ name: "prior minus no memory", meanExcessPct: -1.2, ciLow: -2.4, ciHigh: -0.1 }] }));
    expect(s.verdict).toBe("trailed");
    expect(evidenceSentence(s)).toContain("trailed No memory");
  });

  it("stays inconclusive when the interval straddles zero", () => {
    const s = summariseEvidence(report({ deltas: [{ name: "prior minus no memory", meanExcessPct: 0.4, ciLow: -1.2, ciHigh: 2.0 }] }));
    expect(s.verdict).toBe("inconclusive");
    expect(evidenceSentence(s)).toContain("not distinguishable");
  });

  it("does not turn arm means into a proven difference without a paired interval", () => {
    const s = summariseEvidence(report());
    expect(s.verdict).toBe("unpaired");
    expect(evidenceSentence(s)).toContain("not yet a proven difference");
  });

  it("matches the demo's 'No notebook' baseline", () => {
    const s = summariseEvidence(report({ arms: [arm("Prior", "Prior", 4.1), arm("No notebook", "No notebook", 0.6)] }));
    expect(s.baselineLabel).toBe("No notebook");
    expect(evidenceSentence(s)).toContain("No notebook");
  });
});
