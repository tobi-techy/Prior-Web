import { describe, expect, it } from "vitest";
import { mapCase, mapCaseDetail, newestFirst, parseCasePage, parseReplay } from "@/lib/api/map/cases";
import { decidingCheckBack, mapCheckBack, mapCheckBacks } from "@/lib/api/map/checkbacks";
import { mapEval, parseEval } from "@/lib/api/map/evals";
import { mapHealth, parseHealth } from "@/lib/api/map/health";
import { lastUsedByKey, mapKey, mapUsage, parseKeyPage, parseUsagePage } from "@/lib/api/map/keys";
import { mapOverview, parseOverview } from "@/lib/api/map/overview";
import { mapGraph, mapRule, parseRulePage, ruleIndex } from "@/lib/api/map/rules";
import { mapSubject, parseSubjectPage } from "@/lib/api/map/subjects";
import { RecallSchema } from "@/lib/api/schemas";
import { fixture } from "./fixtures";

const cases = parseCasePage(fixture("cases")).items;
const rules = parseRulePage(fixture("rules")).items;
const index = ruleIndex(rules);

describe("fixtures parse with the runtime schemas", () => {
  it.each([
    ["cases", parseCasePage],
    ["rules", parseRulePage],
    ["subjects", parseSubjectPage],
    ["keys", parseKeyPage],
    ["usage", parseUsagePage],
    ["overview", parseOverview],
    ["eval", parseEval],
    ["health", parseHealth],
    ["replay", parseReplay],
    ["recall", (j: unknown) => RecallSchema.parse(j)],
  ] as const)("%s", (name, parse) => {
    expect(() => parse(fixture(name))).not.toThrow();
  });

  it("timestamps are ISO-8601 UTC", () => {
    expect(cases[0]!.decided_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/);
  });
});

describe("cases", () => {
  it("maps a settled replay case to a Cases row", () => {
    const row = mapCase(cases[0]!);
    expect(row.id).toBe("case_replay_spot_act_i_the_ai_prophecy_20261026");
    expect(row.token).toBe("ACT");
    expect(row.coin).toBe("act");
    expect(row.decision).toBe("Buy");
    expect(row.outcome).toBe("Win");
    expect(row.state).toBe("settled");
    expect(row.pnlPct).toBeCloseTo(1.9855, 3);
    expect(row.excessPct).toBeCloseTo(2.4663, 3);
    // pnl_usd is null on replay cases, so dollars are size x pnl_pct
    const size = cases[0]!.size!.quote_amount;
    expect(row.pnlUsd).toBeCloseTo(Math.round(size * 1.9855181575624485) / 100, 2);
  });

  it("sorts newest first by instant, not by string", () => {
    const shuffled = [...cases].reverse();
    const sorted = newestFirst(shuffled);
    const times = sorted.map((c) => Date.parse(c.decided_at));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("builds the case slide-over with replay and recalled rules", () => {
    const d = mapCaseDetail(cases[0]!, parseReplay(fixture("replay")), index);
    expect(d.id).toBe(cases[0]!.id);
    expect(d.title).toMatch(/^Bought \$ACT on .* WAT\. [+−-]?\d/);
    expect(d.inputs.length).toBeGreaterThan(0);
    expect(d.inputs[0]!.signal).toBe("market_cap_usd");
    expect(d.nearest).toEqual([]); // not in the API yet: empty, never sample
    expect(d.replay.command).toBe(`prior replay ${cases[0]!.id} --audit`);
  });
});

describe("check-backs", () => {
  it("joins each case with its deciding check-back", () => {
    const c = cases[0]!;
    const cb = decidingCheckBack(c)!;
    expect(cb.horizon).toBe("24h");
    const row = mapCheckBack(c, index, Date.parse("2026-12-05T00:00:00Z"))!;
    expect(row.caseId).toBe(c.id);
    expect(row.status).toBe("Settled");
    expect(row.price.decision).toBe(c.snapshot.facts.price_usd);
    expect(row.price.settle).toBe(cb.price_usd);
    expect(row.excessPct).toBeCloseTo(row.tokenMovePct - row.solMovePct, 6);
    expect(["correct_take", "bad_take"]).toContain(row.outcome);
  });

  it("returns one row per case that has a check-back", () => {
    expect(mapCheckBacks(cases, index)).toHaveLength(cases.filter((c) => c.check_backs.length).length);
  });
});

describe("rules and memory graph", () => {
  it("maps a lineage with newest version first and API stats", () => {
    const r = mapRule(rules[0]!);
    expect(r.id).toBe("R-market_cap_usd-ge-3.17823e_06");
    expect(r.status).toBe("active");
    expect(r.firesTotal).toBe(rules[0]!.stats.fired);
    expect(r.fires7d).toBeNull(); // gap: fires_7d series
    expect(r.ci).toBeNull(); // gap: CI/FDR
    expect(r.versions[0]!.version).toBe(`v${Math.max(...rules[0]!.versions.map((v) => v.version))}`);
  });

  it("indexes rule versions for recall lookups and draws a graph", () => {
    for (const v of rules[0]!.versions) expect(index.byVersion.get(v.id)?.handle).toBe(rules[0]!.handle);
    const g = mapGraph(rules, new Map(cases.map((c) => [c.id, c])));
    expect(g.nodes.some((n) => n.id === rules[0]!.handle)).toBe(true);
  });
});

describe("overview, evals, keys, usage, health, subjects", () => {
  it("overview keeps the API's numbers", () => {
    const o = parseOverview(fixture("overview"));
    const m = mapOverview(o);
    expect(m.kpis.values[0]).toBe(o.metrics.trades_taken.value.toLocaleString("en-US"));
    expect(m.kpis.values[2]).toBe(`${o.metrics.win_rate.value.toFixed(1)}%`);
    expect(m.health.label).toBe(`${o.memory_health.replay.passed} of ${o.memory_health.replay.total} replays pass`);
    expect(m.recent).toHaveLength(o.recent_decisions.length);
  });

  it("evals maps every arm and the held-out slice", () => {
    const e = parseEval(fixture("eval"));
    const m = mapEval(e);
    expect(m.arms.map((a) => a.name)).toEqual(e.arms.map((a) => a.name));
    expect(m.arms.find((a) => a.name === "prior")?.label).toBe("Prior");
    expect(m.holdout).toHaveLength(Object.keys(e.holdout).length);
  });

  it("keys never carry a token and take last used from usage", () => {
    const keys = parseKeyPage(fixture("keys")).items;
    const usage = parseUsagePage(fixture("usage")).items;
    const used = lastUsedByKey(usage);
    const k = mapKey(keys[0]!, used.get(keys[0]!.id) ?? null);
    expect(k.prefix).toMatch(/^pr_test_/);
    expect(JSON.stringify(k)).not.toMatch(/token/);
    expect(k.lastUsedAt).toBe(usage.find((u) => u.key_id === keys[0]!.id)?.day ?? null);
    expect(k.createdBy).toBeNull(); // gap: created_by
    expect(mapUsage(usage[0]!).calls).toBe(usage[0]!.calls);
  });

  it("health and subjects", () => {
    const h = mapHealth(parseHealth(fixture("health")));
    expect(h.casesRecorded).toBe(238);
    expect(h.ok).toBe(true);
    const subjects = parseSubjectPage(fixture("subjects")).items;
    expect(subjects.map(mapSubject)).toEqual([]);
    const one = mapSubject({ id: "subj_1", external_id: "whale-7", agent_id: "ag", known_at: "2026-12-01T00:00:00Z", created_at: "2026-12-01T00:00:00Z", synthetic: false, stats: { cases: 4, settled: 2, pnl_usd: 10, trades: 3, skips: 1, win_rate: 50, rules: 0, rules_proposed: 0 }, rules: [] });
    expect(one.state).toBe("Checking back");
    expect(one.excessVsSol).toBeNull(); // gap
  });
});
