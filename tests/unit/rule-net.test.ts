import { describe, expect, it } from "vitest";
import { aggregateRuleNet, type RuleNetInput } from "@/lib/rule-net";

const row = (over: Partial<RuleNetInput> = {}): RuleNetInput => ({
  ruleId: "R-1",
  action: "Skip",
  counterfactual: false,
  pnlUsd: 10,
  feeUsd: 1,
  ...over,
});

describe("aggregateRuleNet", () => {
  it("subtracts fees from realised P&L", () => {
    const out = aggregateRuleNet([row({ pnlUsd: 100, feeUsd: 7 }), row({ pnlUsd: -40, feeUsd: 3 })]);
    expect(out["R-1"]!.realisedUsd).toBe(60);
    expect(out["R-1"]!.feesUsd).toBe(10);
    expect(out["R-1"]!.netUsd).toBe(50);
    expect(out["R-1"]!.settled).toBe(2);
  });

  it("keeps skipped-trade savings out of net", () => {
    const out = aggregateRuleNet([row({ counterfactual: true, pnlUsd: -25, feeUsd: null })]);
    expect(out["R-1"]!.counterfactualUsd).toBe(25);
    expect(out["R-1"]!.netUsd).toBe(0);
    expect(out["R-1"]!.realisedUsd).toBe(0);
  });

  it("counts taken trades whose fees are missing instead of pretending they were free", () => {
    const out = aggregateRuleNet([row({ pnlUsd: 20, feeUsd: null })]);
    expect(out["R-1"]!.missingFees).toBe(1);
    expect(out["R-1"]!.netUsd).toBe(20);
  });

  it("does not count unsettled cases as zero profit", () => {
    const out = aggregateRuleNet([row({ pnlUsd: null, feeUsd: null })]);
    expect(out["R-1"]!.cases).toBe(1);
    expect(out["R-1"]!.settled).toBe(0);
    expect(out["R-1"]!.netUsd).toBe(0);
  });

  it("rounds to cents", () => {
    const out = aggregateRuleNet([row({ pnlUsd: 0.1 }), row({ pnlUsd: 0.2 })]);
    expect(out["R-1"]!.realisedUsd).toBe(0.3);
  });
});
