import { describe, expect, it } from "vitest";
import { buildAskContext, buildAskMessages, extractSources, normaliseQuestion, MAX_CONTEXT_CASES, MAX_CONTEXT_RULES, MAX_QUESTION_CHARS } from "@/lib/ai/ask";
import type { Case, Rule } from "@/lib/types";

const c = (i: number, over: Partial<Case> = {}): Case => ({
  id: `case_${i}`,
  coin: "moodeng",
  token: `T${i}`,
  subject: "wallet:7xKX",
  strategy: "spot",
  decision: i % 2 ? "Buy" : "Skip",
  outcome: i % 2 ? "Win" : "Dump avoided",
  pnlUsd: i % 2 ? 120 : -40,
  counterfactual: i % 2 === 0,
  sizeUsd: 2400,
  seenAt: "11:31",
  decidedAt: `2026-12-0${(i % 9) + 1}T10:31:00Z`,
  needsReview: i === 3,
  state: "settled",
  ...over,
});

const r = (i: number): Rule => ({
  id: `R-${10 + i}`,
  kind: "rule",
  sentence: `Rule number ${i}`,
  scope: "Agent",
  status: i === 0 ? "proposed" : "active",
  fires7d: null,
  firesTotal: i * 3,
  n: i,
  ci: null,
  savedUsd: null,
  condition: "x > 1",
  effect: "skip",
  why: "because",
  missedUsd: 0,
  dumpsAvoided: 0,
  runnersMissed: 0,
  hitRate: 0.5,
  excess30d: null,
  plain: "plain",
  fdr: null,
  holdout: null,
  hub: "Holders",
  createdDay: 0,
  versions: [],
});

describe("normaliseQuestion", () => {
  it("trims, collapses whitespace and caps length", () => {
    expect(normaliseQuestion("  why   did R-14 skip?  ")).toBe("why did R-14 skip?");
    const long = "x".repeat(MAX_QUESTION_CHARS + 50);
    expect(normaliseQuestion(long)).toHaveLength(MAX_QUESTION_CHARS);
  });

  it("returns empty for non-strings", () => {
    expect(normaliseQuestion(undefined)).toBe("");
    expect(normaliseQuestion(42)).toBe("");
  });
});

describe("buildAskContext", () => {
  it("caps cases and rules and keeps the screen's order", () => {
    const ctx = buildAskContext("launch-scout", Array.from({ length: 80 }, (_, i) => c(i)), Array.from({ length: 60 }, (_, i) => r(i)));
    expect(ctx.cases).toHaveLength(MAX_CONTEXT_CASES);
    expect(ctx.rules).toHaveLength(MAX_CONTEXT_RULES);
    expect(ctx.cases[0]!.id).toBe("case_0");
    expect(ctx.agent).toBe("launch-scout");
  });

  it("carries the decision, outcome and P&L the model is allowed to cite", () => {
    const ctx = buildAskContext("agent", [c(3)], []);
    expect(ctx.cases[0]).toMatchObject({ id: "case_3", token: "T3", decision: "Buy", outcome: "Win", pnlUsd: 120, needsReview: true });
  });
});

describe("buildAskMessages", () => {
  it("puts the question and the digest in one user turn under a strict system prompt", () => {
    const ctx = buildAskContext("agent", [c(0)], [r(0)]);
    const messages = buildAskMessages("why did it skip?", ctx);
    expect(messages[0]!.role).toBe("system");
    expect(messages[0]!.content).toMatch(/only the DATA block/i);
    expect(messages[1]!.content).toContain("QUESTION: why did it skip?");
    expect(messages[1]!.content).toContain("case_0");
    expect(messages[1]!.content).toContain("R-10");
  });

  it("says plainly when there is nothing loaded", () => {
    const messages = buildAskMessages("q", buildAskContext("agent", [], []));
    expect(messages[1]!.content).toContain("no cases are loaded");
    expect(messages[1]!.content).toContain("no rules are loaded");
  });
});

describe("extractSources", () => {
  const ctx = buildAskContext("agent", [c(0), c(1)], [r(0)]);

  it("keeps only ids that were actually in the digest, in order, without duplicates", () => {
    expect(extractSources("case_1 and R-10 match; case_1 again.", ctx)).toEqual(["case_1", "R-10"]);
  });

  it("drops an invented id so it cannot become a link", () => {
    expect(extractSources("see case_999999 and R-99", ctx)).toEqual([]);
  });

  it("caps the list at five citations", () => {
    const many = buildAskContext("agent", Array.from({ length: 10 }, (_, i) => c(i)), []);
    const text = Array.from({ length: 10 }, (_, i) => `case_${i}`).join(" ");
    expect(extractSources(text, many)).toHaveLength(5);
  });
});
