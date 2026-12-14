import { describe, expect, it } from "vitest";
import { mapCase, mapCaseDetail, newestFirst, parseCasePage, parseCaseSummaryPage, parseReplay, parseSimilarPage } from "@/lib/api/map/cases";
import { mapCheckBackJoined, parseCheckBackJoinedPage } from "@/lib/api/map/checkbacks";
import { mapEval, parseEval } from "@/lib/api/map/evals";
import { mapHealth, parseHealth } from "@/lib/api/map/health";
import { lastUsedByKey, mapKey, mapUsage, parseKeyPage, parseUsagePage } from "@/lib/api/map/keys";
import { mapOverview, parseOverview } from "@/lib/api/map/overview";
import { mapRule, parseRulePage, ruleIndex } from "@/lib/api/map/rules";
import { mapMemoryGraph, parseMemoryGraph } from "@/lib/api/map/memory-graph";
import { mapSubject, parseSubjectPage } from "@/lib/api/map/subjects";
import { mapWhoAmI, parseWhoAmI } from "@/lib/api/map/whoami";
import { CaseSchema, RecallSchema } from "@/lib/api/schemas";
import { fixture } from "./fixtures";

const cases = parseCasePage(fixture("cases")).items;
const summary = parseCaseSummaryPage(fixture("cases-summary"));
const joined = parseCheckBackJoinedPage(fixture("checkbacks-joined")).items;
const rules = parseRulePage(fixture("rules")).items;
const index = ruleIndex(rules);

describe("fixtures parse with the runtime schemas", () => {
  it.each([
    ["cases", parseCasePage],
    ["cases-summary", parseCaseSummaryPage],
    ["checkbacks-joined", parseCheckBackJoinedPage],
    ["whoami", parseWhoAmI],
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
    const d = mapCaseDetail({ ...cases[0]!, replay: parseReplay(fixture("replay")) }, index, null, null);
    expect(d.id).toBe(cases[0]!.id);
    expect(d.title).toMatch(/^Bought \$ACT on .* WAT\. [+−-]?\d/);
    expect(d.inputs.length).toBeGreaterThan(0);
    expect(d.inputs[0]!.signal).toBe("market_cap_usd");
    expect(d.nearest).toEqual([]); // no neighbour and no stored trace: empty, never sample
    expect(d.trace).toEqual([]);
    expect(d.replay.command).toBe(`prior replay ${cases[0]!.id} --audit`);
  });

  it("carries the market at decision, and leaves a fact it never read missing", () => {
    const parsed = CaseSchema.parse({
      ...cases[0]!,
      market: {
        seen_at: "2026-10-26T00:00:00Z",
        facts: [
          { key: "price_usd", label: "Price", unit: "usd", value: 0.0084, source: "coingecko", known_at: "2026-10-26T00:00:00Z", status: "present" },
          { key: "volume_usd", label: "24h volume", unit: "usd", value: null, source: "coingecko_onchain", known_at: null, status: "missing" },
        ],
        regime_tags: ["low_liquidity"],
        regime_derived: true,
      },
    });
    const d = mapCaseDetail(parsed, index, null, null);

    expect(d.market.seenAt).toBe("2026-10-26T00:00:00Z");
    expect(d.market.facts.map((f) => [f.key, f.value, f.present])).toEqual([
      ["price_usd", 0.0084, true],
      ["volume_usd", null, false],
    ]);
    expect(d.market.facts[0]!.source).toBe("coingecko");
    expect(d.market.regimeTags).toEqual(["low_liquidity"]);
    expect(d.market.regimeDerived).toBe(true);
  });

  it("shows no market rows for a case served without them rather than inventing any", () => {
    const d = mapCaseDetail(cases[0]!, index, null, null);

    expect(d.market.facts).toEqual([]);
    expect(d.market.regimeTags).toEqual([]);
    expect(d.market.seenAt).toBe(cases[0]!.snapshot.seen_at);
  });

  it("names an audit that never ran instead of calling it failed", () => {
    const stored = parseReplay(fixture("replay"));
    const ran = mapCaseDetail({ ...cases[0]!, replay: stored }, index, null, null);
    const unrun = mapCaseDetail(cases[0]!, index, null, null);

    expect(ran.audit.state).toBe(ran.audit.passed ? "passed" : "failed");
    expect(ran.audit.cutoff).toBe(stored.cutoff);
    expect(ran.audit.line).toMatch(/visible_at/);
    // A second argument is not the audit. The panel reads the field the case read stored.
    expect(unrun.audit.state).toBe("not_run");
    expect(unrun.audit.passed).toBe(false);
    expect(unrun.audit.visible).toEqual([]);
    expect(unrun.audit.excluded).toEqual([]);
  });

  it("puts a rule known after the cutoff under excluded, not visible", () => {
    const stored = parseReplay({
      ...(fixture("replay") as Record<string, unknown>),
      passed: false,
      visible: [{ kind: "rule", id: "rv_now", handle: "R-now", known_at: "2026-10-25T00:00:00Z", text: "Known in time." }],
      excluded: [{ kind: "rule", id: "rv_later", handle: "R-later", known_at: "2026-10-29T00:00:00Z", text: "Known later." }],
    });
    const d = mapCaseDetail({ ...cases[0]!, replay: stored }, index, null, null);

    expect(d.audit.state).toBe("failed");
    expect(d.audit.visible.map((rule) => rule.id)).toEqual(["rv_now"]);
    expect(d.audit.excluded.map((rule) => rule.id)).toEqual(["rv_later"]);
    expect(d.audit.line).toBe("visible_at hid 1 rule known after the cutoff.");
  });

  it("reads the neighbours and the recall trace off the detail sub-routes", () => {
    const similar = parseSimilarPage(fixture("case-similar"));
    const trace = {
      trace_id: "tr_case",
      steps: [
        { at: "2026-12-05T09:50:34.900000Z", step: "load_case", ms: 0.4, detail: "1 case read" },
        { at: "2026-12-05T09:50:35.033624Z", step: "recall", ms: 3.1, detail: "0 rules, 5 neighbours" },
      ],
    };
    const d = mapCaseDetail(cases[0]!, index, similar, trace);
    expect(d.nearest.length).toBe(similar.items.length);
    expect(d.similarCases).toBe(similar.items.length);
    expect(d.nearest[0]!.caseId).toBe(similar.items[0]!.case_id);
    expect(d.nearest[0]!.similarity).toBe(similar.items[0]!.similarity);
    expect(d.nearest[0]!.decision).toBe("Bet yes");
    expect(d.nearest[0]!.outcome).toBe("Resolved yes");
    expect(d.nearest[0]!.excess).toMatch(/^[+−]?\d/);
    expect(d.nearest[0]!.settled).toMatch(/^\d{1,2} \w{3} \d{2}:\d{2}$/);
    expect(d.trace.length).toBe(2);
    expect(d.trace[1]!.step).toBe("recall");
  });

  it("names a neighbour that has not settled instead of inventing an outcome", () => {
    const d = mapCaseDetail(cases[0]!, index, parseSimilarPage({
      items: [{ case_id: "case_x", symbol: "$BONK", similarity: 0.91, action: "buy", label: null, excess_return_pct: null, settled_at: null }],
      next_cursor: null,
    }), null);
    expect(d.nearest[0]!.outcome).toBe("Checking back");
    expect(d.nearest[0]!.excess).toBe("—");
    expect(d.nearest[0]!.settled).toBe("—");
  });
});

describe("cases list and summary rows", () => {
  it("keeps the API's page total and reads the excess return the summary row carries", () => {
    expect(summary.total).toBe(238);
    expect(summary.items).toHaveLength(5);
    const row = summary.items[0]!;
    const mapped = mapCase(row);
    expect(mapped.id).toBe(row.id);
    expect(mapped.token).toBe(row.instrument.symbol);
    const outcome = row.outcome && "excess_return_pct" in row.outcome ? row.outcome : null;
    expect(mapped.excessPct).toBeCloseTo(outcome!.excess_return_pct!, 6);
    expect(newestFirst(summary.items).map((c) => c.decided_at)).toEqual([...summary.items.map((c) => c.decided_at)].sort());
  });
});

describe("check-backs", () => {
  it("reads the moves, the excess and the dollar effect straight from the joined row", () => {
    const row = joined[0]!;
    const cb = mapCheckBackJoined(row, Date.parse("2026-12-05T08:03:15Z"));
    expect(cb.id).toBe(row.id);
    expect(cb.caseId).toBe(row.case_id);
    expect(cb.token).toBe(row.case.instrument.symbol.replace(/^\$/, ""));
    expect(cb.price.decision).toBe(row.price.at_decision);
    expect(cb.price.settle).toBe(row.status === "settled" ? row.price.at_check : null);
    expect(cb.tokenMovePct).toBe(row.token_move_pct);
    expect(cb.solMovePct).toBe(row.sol_move_pct);
    expect(cb.excessPct).toBe(row.excess_pct);
    expect(cb.effectUsd).toBe(row.effect_usd);
    expect(cb.outcome).toBe(row.outcome);
    expect(cb.sol.decision).toBe(row.sol.at_decision);
  });

  it("marks a settled row final and keeps the settle payload, but no recall trace", () => {
    const settled = joined.find((r) => r.status === "settled")!;
    const cb = mapCheckBackJoined(settled);
    expect(cb.status).toBe("Settled");
    expect(cb.progress).toBe(100);
    expect(cb.timeline.checked).not.toBeNull();
    expect(cb.dev.settle).not.toBeNull();
    // A joined row carries no recall call: the console must not invent one.
    expect(cb.dev.request).toBeNull();
    expect(cb.dev.response).toBeNull();
    expect(cb.dev.asOfCutoff).toBeNull();
  });

  it("reads a pending row as still checking back with no outcome", () => {
    const pending = { ...joined[0]!, status: "pending" as const, due_at: "2026-12-06T00:00:00Z", known_at: null, outcome: null, effect_usd: null, excess_pct: null, token_move_pct: null, sol_move_pct: null };
    const cb = mapCheckBackJoined(pending as unknown as typeof joined[number], Date.parse("2026-12-05T08:03:15Z"));
    expect(cb.status).toBe("Checking back");
    expect(cb.outcome).toBeNull();
    expect(cb.effectUsd).toBeNull();
    expect(cb.progress).toBeLessThan(100);
    expect(cb.dev.settle).toBeNull();
  });
});

describe("whoami", () => {
  it("names the key's agent, the plan and the server that answered, and never the key", () => {
    const w = parseWhoAmI(fixture("whoami"));
    const a = mapWhoAmI(w);
    expect(a.agentName).toBe(w.agent.name);
    expect(a.agentCases).toBe(w.agent.cases);
    expect(a.keyPrefix).toBe(w.key.prefix);
    expect(a.env).toBe(w.key.env);
    expect(a.planName).toBe(w.plan.name);
    expect(a.serverVersion).toBe(w.server.version);
    expect(a.asOf).toBe(w.server.as_of);
    expect(a.ownerName).toBe(w.owner?.name ?? null);
    expect(JSON.stringify(a)).not.toMatch(/pr_[a-z0-9]{20,}/);
  });
});

describe("rules and memory graph", () => {
  it("maps a lineage with newest version first and API stats", () => {
    const r = mapRule(rules[0]!);
    expect(r.id).toBe("R-market_cap_usd-ge-3.17823e_06");
    expect(r.status).toBe("active");
    expect(r.firesTotal).toBe(rules[0]!.stats.fired);
    expect(r.fires7d).toBeNull(); // this fixture predates the series
    expect(r.ci).toBeNull();
    expect(r.versions[0]!.version).toBe(`v${Math.max(...rules[0]!.versions.map((v) => v.version))}`);
  });

  it("uses the gate measurement the API already sends instead of dropping it", () => {
    const base = rules[0]!;
    const r = mapRule({
      ...base,
      stats: {
        ...base.stats,
        fires_7d: [1, 0, 2, 1, 0, 3, 1],
        q_value: 0.04,
        ci: { low: 1.2, high: 3.4 },
        holdout: { n: 120, mean_edge_pct: 2.5, ci_low: 0.4, ci_high: 4.6 },
        excess_30d_pct: 1.8,
      },
    });
    expect(r.fires7d).toEqual([1, 0, 2, 1, 0, 3, 1]);
    expect(r.fdr).toBe(0.04);
    expect(r.ci).toEqual([1.2, 3.4]);
    expect(r.holdout).toEqual({ n: 120, excess: 2.5 });
    expect(r.excess30d).toBe(1.8);
  });

  it("keeps a holdout with no reported edge honest instead of inventing zero", () => {
    const base = rules[0]!;
    const r = mapRule({ ...base, stats: { ...base.stats, holdout: { n: 40, mean_edge_pct: null, ci_low: null, ci_high: null } } });
    expect(r.holdout).toEqual({ n: 40, excess: null });
  });

  it("indexes rule versions for recall lookups", () => {
    for (const v of rules[0]!.versions) expect(index.byVersion.get(v.id)?.handle).toBe(rules[0]!.handle);
  });

  it("draws the graph the API built for one as_of, day by day", () => {
    const raw = parseMemoryGraph(fixture("memory-graph"));
    const g = mapMemoryGraph(raw);
    expect(g.nodes.map((n) => n.id)).toEqual(raw.nodes.map((n) => n.id));
    expect(g.counts).toEqual(raw.counts);
    expect(g.truncated).toBe(false);
    expect(g.asOf).toBe(raw.as_of);
    const rule = g.nodes.find((n) => n.id === "R-1")!;
    expect(rule.type).toBe("rule");
    expect(rule.day).toBeCloseTo(8.54, 2); // 29 Nov 12:00 UTC, 8.54 days after the window opens on 21 Nov 00:00 WAT
    expect(rule.open).toBe("rule");
    expect(rule.knownAt).toBe("2026-11-29T12:00:00Z");
    const signal = g.nodes.find((n) => n.id === "signal:top10_holders_pct")!;
    expect(signal.type).toBe("hub"); // the console draws a signal as a hub
    expect(signal.slot).toBe(1);
    expect(signal.day).toBe(-1); // a signal has no birth day to fade against
    const outcome = g.nodes.find((n) => n.id === "outcome:case_a")!;
    expect(outcome.type).toBe("outcome");
    expect(outcome.state).toBe("win");
    expect(outcome.refId).toBe("case_a"); // the ring opens the case that settled
  });

  it("drops an edge the API drew to a node it left out of the picture", () => {
    const raw = parseMemoryGraph(fixture("memory-graph"));
    const g = mapMemoryGraph({ ...raw, edges: [...raw.edges, { a: "case_a", b: "case_gone", kind: "used" }] });
    expect(g.edges.map((e) => [e.a, e.b, e.kind])).toEqual(raw.edges.map((e) => [e.a, e.b, e.kind]));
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

  it("overview reads a case nothing has audited yet, which the API sends as a null audit", () => {
    const json = fixture("overview") as { recent_decisions: Record<string, unknown>[] };
    json.recent_decisions[0]!.audit = null;
    const o = parseOverview(json);
    expect(o.recent_decisions[0]!.audit).toBeNull();
    expect(mapOverview(o).recent).toHaveLength(o.recent_decisions.length);
  });

  it("evals maps every arm and the held-out slice", () => {
    const e = parseEval(fixture("eval"));
    const m = mapEval(e);
    expect(m.arms.map((a) => a.name)).toEqual(e.arms.map((a) => a.name));
    expect(m.arms.find((a) => a.name === "prior")?.label).toBe("Prior");
    expect(m.holdout).toHaveLength(Object.keys(e.holdout).length);
    expect(m.arms[0]!.rugsAvoided).toBeNull();
  });

  it("a published comparison keeps a zero instead of a blank", () => {
    const e = parseEval({
      id: "published_ag_replay_spot",
      dataset: "ag_replay_spot",
      mode: "walk_forward",
      known_at: "2026-12-05T09:50:23Z",
      attribution: "Data by Coingecko API",
      benchmark: "SOL",
      separates_arms: false,
      note: "This set does not separate the arms.",
      arms: [{ name: "prior", metrics: { cases: 506, mean_excess_when_proceed: 0.083, rugs_avoided: 0, scams_avoided: 0, runners_missed: 0, prior_minus_no_memory_pct: 0.004, ci_low: 0, ci_high: 0.012 } }],
      holdout: [{ name: "prior", metrics: { cases: 101, mean_excess_when_proceed: 0.0789, rugs_avoided: 0, scams_avoided: 0, runners_missed: 0, prior_minus_no_memory_pct: 0, ci_low: 0, ci_high: 0 } }],
      deltas: { "prior - no_memory": { mean_excess_pct: 0.004, ci_low: 0, ci_high: 0.012 } },
      disagreements: [],
      synthetic: false,
    });
    const m = mapEval(e);
    expect(m.arms.map((a) => a.name)).toEqual(["prior"]);
    expect(m.holdout[0]!.rugsAvoided).toBe(0);
    expect(m.holdout[0]!.runnersMissed).toBe(0);
    expect(m.holdout[0]!.liftPct).toBe(0);
    expect(m.separatesArms).toBe(false);
    expect(m.benchmark).toBe("SOL");
    expect(m.note).toMatch(/does not separate/);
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
