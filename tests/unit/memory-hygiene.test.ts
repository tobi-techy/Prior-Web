import { describe, expect, it } from "vitest";
import { effectPolarity, memoryHygiene } from "@/lib/memory-hygiene";
import type { Rule } from "@/lib/types";

const rule = (over: Partial<Rule>): Rule => ({
  id: "R-1",
  kind: "rule",
  sentence: "Skip launches where the top 10 holders own more than 35%",
  scope: "Agent",
  status: "active",
  fires7d: null,
  firesTotal: 0,
  n: 0,
  ci: null,
  savedUsd: null,
  condition: "top10_share > 35%",
  effect: "skip",
  why: "",
  missedUsd: 0,
  dumpsAvoided: 0,
  runnersMissed: 0,
  hitRate: 0,
  excess30d: null,
  plain: "",
  fdr: null,
  holdout: null,
  hub: "Holders",
  createdDay: 0,
  versions: [],
  ...over,
});

describe("effectPolarity", () => {
  it("reads skip as negative and buy as positive", () => {
    expect(effectPolarity("skip")).toBe(-1);
    expect(effectPolarity("Skip: top10 over 35%")).toBe(-1);
    expect(effectPolarity("buy 0.5x")).toBe(1);
    expect(effectPolarity("size up")).toBe(1);
  });

  it("refuses to guess", () => {
    expect(effectPolarity("hold")).toBe(0);
  });
});

describe("memoryHygiene", () => {
  it("finds two rules that read the same condition in opposite directions", () => {
    const h = memoryHygiene([
      rule({ id: "R-04", effect: "skip" }),
      rule({ id: "R-11", effect: "buy 0.5x", sentence: "Buy launches where the top 10 holders own under 35%" }),
    ]);
    expect(h.contradictions).toEqual([["R-04", "R-11"]]);
    expect(h.duplicates).toEqual([]);
  });

  it("finds the same rule recorded twice", () => {
    const h = memoryHygiene([rule({ id: "R-04" }), rule({ id: "R-09", sentence: "Skip launches where top 10 holders own more than 35%" })]);
    expect(h.duplicates).toEqual([["R-04", "R-09"]]);
    expect(h.contradictions).toEqual([]);
  });

  it("leaves different conditions alone", () => {
    const h = memoryHygiene([rule({ id: "R-04" }), rule({ id: "R-11", condition: "holders < 500", effect: "skip" })]);
    expect(h.contradictions).toEqual([]);
    expect(h.duplicates).toEqual([]);
  });

  it("ignores paused and revoked rules", () => {
    const h = memoryHygiene([rule({ id: "R-04" }), rule({ id: "R-11", effect: "buy", status: "paused" })]);
    expect(h.contradictions).toEqual([]);
  });

  it("flags an active rule whose condition cannot be tested", () => {
    const h = memoryHygiene([rule({ id: "R-31", condition: "" })]);
    expect(h.untestable).toEqual(["R-31"]);
  });
});
