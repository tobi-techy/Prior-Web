import { CasePageSchema, CaseSchema, CaseSummaryPageSchema, ReplaySchema, SimilarPageSchema, TraceSchema, type ApiCase, type ApiCaseSummary, type ApiExecution, type ApiReplay, type ApiSimilarPage, type ApiTrace } from "../schemas";
import type { RuleIndex } from "./rules";
import { benchmarkReturnOf, coinKey, compare, conditionParts, decisionOf, excessReturnOf, factLabel, factValue, money, outcomeFromLabel, outcomeOf, pnlUsdOf, settledOutcome, signedPct, type CaseOutcome } from "./common";
import { watDayTime, watLong } from "@/lib/time";
import { proofOf } from "@/lib/proof";
import { mapExecutionQuality } from "./quality";
import type { Case, CaseDetail, DecisionInput, MarketAtDecision } from "@/lib/types";

/** A case as GET /v1/cases?fields=summary returns it, or the full case from GET /v1/cases/{id}. */
export type CaseLike = Pick<ApiCaseSummary, "id" | "subject_id" | "kind" | "action" | "instrument" | "decided_at" | "size" | "warnings" | "synthetic"> & { outcome: CaseOutcome; execution?: ApiExecution | null };

/** One Case row for the Cases table. */
export function mapCase(c: CaseLike): Case {
  const o = settledOutcome(c);
  const disputed = !!o?.disputed;
  return {
    id: c.id,
    coin: coinKey(c.instrument.symbol),
    token: c.instrument.symbol.replace(/^\$/, ""),
    subject: c.subject_id ?? "",
    strategy: c.kind,
    decision: decisionOf(c.action),
    outcome: outcomeOf(c),
    pnlUsd: pnlUsdOf(c),
    counterfactual: o?.label === "dump_avoided" || o?.label === "runner_missed",
    sizeUsd: c.size?.quote_amount ?? null,
    seenAt: watDayTime(c.decided_at),
    decidedAt: c.decided_at,
    needsReview: disputed || c.warnings.length > 0,
    state: disputed || c.warnings.length ? "needs_review" : o ? "settled" : "checking_back",
    pnlPct: o?.pnl_pct ?? null,
    excessPct: o ? excessReturnOf(o) : null,
    synthetic: c.synthetic,
    proof: proofOf(c.execution),
  };
}

/** Parses one page of /v1/cases. */
export const parseCasePage = (json: unknown) => CasePageSchema.parse(json);
/** Parses one page of /v1/cases?fields=summary, which also carries the row `total` for the sort and search. */
export const parseCaseSummaryPage = (json: unknown) => CaseSummaryPageSchema.parse(json);
export const parseCase = (json: unknown) => CaseSchema.parse(json);
export const parseReplay = (json: unknown) => ReplaySchema.parse(json);
export const parseSimilarPage = (json: unknown) => SimilarPageSchema.parse(json);
export const parseTrace = (json: unknown) => TraceSchema.parse(json);

/** Sorts rows in the browser. Live lists are ordered by the API (sort= on /v1/cases); this is for bundled sample data. */
export const newestFirst = <T extends { decided_at: string }>(rows: T[]) => [...rows].sort((a, b) => (a.decided_at < b.decided_at ? 1 : a.decided_at > b.decided_at ? -1 : 0));

const VERB: Partial<Record<Case["decision"], string>> = { Buy: "Bought", Skip: "Skipped", "Sized down": "Bought less", Sell: "Sold", "Bet yes": "Bet yes on", "Bet no": "Bet no on" };

/** Facts the panel shows first, in this order; any other numeric fact follows. */
const FACT_ORDER = ["market_cap_usd", "volume_usd", "price_usd", "return_1h_pct", "return_24h_pct", "return_7d_pct", "history_points_7d", "sol_price_usd", "sol_return_24h_pct"];

/**
 * The case slide-over from GET /v1/cases/{id}. The replay audit is the stored `replay` field.
 * Fields the API does not provide yet (similar cases, the original recall trace) come back empty;
 * the panel says so instead of showing sample values.
 */
export function mapCaseDetail(
  c: ApiCase,
  rules: RuleIndex,
  similar: ApiSimilarPage | null,
  trace: ApiTrace | null,
): CaseDetail {
  const nearest = (similar?.items ?? []).map((n) => ({
    caseId: n.case_id,
    coin: coinKey(n.symbol),
    token: n.symbol.replace(/^\$/, ""),
    similarity: n.similarity,
    decision: decisionOf(n.action),
    outcome: outcomeFromLabel(n.label),
    excess: n.excess_return_pct == null ? "—" : signedPct(n.excess_return_pct, 1),
    settled: n.settled_at ? watDayTime(n.settled_at) : "—",
  }));

  const row = mapCase(c);
  // Fees only exist when the API sends an execution record; when it does, the panel can show what is left after them.
  const execution = proofOf(c.execution);
  const feesUsd = execution?.feesUsd ?? null;
  const netPnlUsd = row.pnlUsd != null && feesUsd != null ? row.pnlUsd - feesUsd : null;
  const o = settledOutcome(c);
  const recalledRules = (c.recalled?.retrieved ?? []).filter((r) => r.type === "rule");
  const matched = recalledRules.filter((r) => r.matched);
  const facts = c.snapshot.facts;

  const inputs: DecisionInput[] = [];
  const numericKeys = Object.keys(facts).filter((k) => typeof facts[k] === "number");
  const ordered = [...FACT_ORDER.filter((k) => numericKeys.includes(k)), ...numericKeys.filter((k) => !FACT_ORDER.includes(k))];
  for (const key of ordered) {
    const value = facts[key] as number;
    const limit = recalledRules
      .map((r) => ({ r, part: conditionParts(rules.byVersion.get(r.id)?.condition ?? {}).find((p) => p.fact === key) }))
      .find((x) => x.part);
    const handle = limit ? (rules.byVersion.get(limit.r.id)?.handle ?? limit.r.id) : null;
    const tripped = limit?.part ? compare(value, limit.part.op, limit.part.value) : false;
    inputs.push({
      signal: key,
      plain: factLabel(key),
      value: factValue(key, value),
      threshold: limit?.part ? `${limit.part.op} ${factValue(key, limit.part.value)}` : "—",
      margin: limit?.part ? marginText(key, value, limit.part.value) : "—",
      ruleId: handle,
      result: limit ? (tripped ? "tripped" : "passed") : "info",
    });
  }

  const verb = VERB[row.decision] ?? row.decision;
  const excess = o ? excessReturnOf(o) : null;
  const result = !o ? "Still checking back." : excess != null ? `${signedPct(excess)} vs SOL.` : `${row.outcome}.`;
  const firedHandles = matched.map((r) => rules.byVersion.get(r.id)?.handle ?? r.id);
  const settledBy = o?.settled_by?.replace("checkback:", "") ?? null;

  const ticks = [{ iso: c.decided_at, label: "decided" }, ...c.check_backs.map((cb) => ({ iso: cb.due_at, label: cb.horizon }))];
  const times = ticks.map((t) => Date.parse(t.iso));
  const lo = Math.min(...times);
  const hi = Math.max(...times);
  const at = (t: number) => (hi === lo ? 50 : 6 + ((t - lo) / (hi - lo)) * 88);
  const stored = c.replay ?? null;
  const cutoffMs = stored ? Date.parse(stored.cutoff) : Date.parse(c.decided_at);
  const hidden = stored ? Object.entries(stored.excluded_as_future).filter(([, n]) => n > 0) : [];
  const rulesOf = (rows: NonNullable<ApiReplay["visible"]> | undefined) =>
    (rows ?? []).map((rule) => ({
      kind: rule.kind,
      id: rule.id,
      handle: rule.handle,
      knownAt: rule.known_at,
      text: rule.text,
    }));
  const excludedRules = rulesOf(stored?.excluded);
  const filterLine = !stored
    ? "Replay has not run for this case."
    : excludedRules.length
      ? `visible_at hid ${excludedRules.length} ${excludedRules.length === 1 ? "rule" : "rules"} known after the cutoff.`
      : hidden.length
        ? `visible_at hid ${hidden.map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`).join(", ")} known after the cutoff.`
        : "visible_at hid nothing. Nothing was known after the cutoff.";

  return {
    id: c.id,
    title: `${verb} $${row.token} on ${watDayTime(c.decided_at)} WAT. ${result}`,
    pnlUsd: row.pnlUsd,
    feesUsd,
    netPnlUsd,
    why: {
      headline: firedHandles.length
        ? `Prior's recall matched ${firedHandles.join(", ")} for this ${row.decision.toLowerCase()}.`
        : `No rule fired. The agent decided ${row.decision.toLowerCase()} on its own reasoning${recalledRules.length ? `; ${recalledRules.length} recalled rule${recalledRules.length === 1 ? "" : "s"} did not match` : ""}.`,
      detail: c.reasoning ?? "The agent recorded no reasoning for this decision.",
    },
    inputs,
    nearest,
    audit: {
      state: stored ? (stored.passed ? "passed" : "failed") : "not_run",
      passed: stored?.passed ?? false,
      line: filterLine,
      cutoff: stored?.cutoff,
      maxKnownAt: stored?.max_known_at,
      objectsTouched: stored?.objects_touched,
      visible: rulesOf(stored?.visible),
      excluded: excludedRules,
    },
    trace: trace?.steps ?? [],
    snapshot: [
      { label: "Seen at", value: watLong(c.snapshot.seen_at) },
      { label: "Instrument", value: `${c.instrument.symbol} · ${c.instrument.venue ?? c.instrument.chain}` },
      { label: "Kind", value: c.kind },
      ...(c.size ? [{ label: "Size", value: `${c.size.quote_amount} ${c.size.quote_ccy}` }] : []),
      ...(typeof facts.price_usd === "number"
        ? [
            {
              label: "Price (CoinGecko)",
              value: `${money(facts.price_usd)}${typeof facts.price_usd_at === "string" ? ` · ${watLong(facts.price_usd_at)}` : ""}`,
            },
          ]
        : []),
      ...(typeof facts.price_usd_source === "string" ? [{ label: "Price source", value: facts.price_usd_source }] : []),
      ...(Array.isArray(facts.regime_tags) && facts.regime_tags.length
        ? [{ label: "Regime", value: (facts.regime_tags as string[]).join(", ") }]
        : []),
    ],
    market: marketOf(c),
    recalled: recalledRules.map((r) => ({ id: rules.byVersion.get(r.id)?.handle ?? r.id, text: rules.byVersion.get(r.id)?.text ?? "Rule version no longer listed", result: r.matched ? "Matched" : "Did not fire" })),
    similarCases: nearest.length,
    outcome: o
      ? [
          { label: "Outcome", value: row.outcome },
          { label: "Return", value: signedPct(o.pnl_pct, 2), tone: (o.pnl_pct ?? 0) < 0 ? "down" : "up" },
          { label: "SOL over the same window", value: signedPct(benchmarkReturnOf(o), 2) },
          { label: "Decision edge", value: signedPct(excessReturnOf(o), 2), tone: (excessReturnOf(o) ?? 0) < 0 ? "down" : "up" },
          { label: "P&L", value: money(row.pnlUsd, { sign: true }) },
          ...(typeof o.brier === "number" ? [{ label: "Brier", value: o.brier.toFixed(3) }] : []),
          { label: "Settled", value: `${watDayTime(o.settled_at)}${settledBy ? ` · ${settledBy}` : ""}` },
        ]
      : [{ label: "Outcome", value: "Checking back" }],
    review: o?.disputed
      ? { reason: "This outcome is disputed.", primary: "Open in Check-backs", secondary: "Keep" }
      : c.warnings.length
        ? { reason: c.warnings.join(" "), primary: "Open in Check-backs", secondary: "Keep" }
        : undefined,
    replay: {
      headline: stored ? (stored.replay_match ? "Replaying at the cutoff gives the same recall." : "Replaying at the cutoff gives a different recall.") : "",
      cutoffPct: at(cutoffMs),
      ticks: ticks.map((t, i) => ({ at: at(times[i]!), label: t.label })),
      facts: stored
        ? [
            { label: "cutoff", value: watLong(stored.cutoff) },
            { label: "max known_at", value: stored.max_known_at ? watLong(stored.max_known_at) : "—" },
            { label: "objects read", value: String(stored.objects_touched) },
            ...hidden.map(([k, n]) => ({ label: `hidden ${k.replace(/_/g, " ")}`, value: String(n) })),
          ]
        : [],
      command: `prior replay ${c.id} --audit`,
    },
    json: c as unknown as Record<string, unknown>,
    proof: proofOf(c.execution),
    executionQuality: mapExecutionQuality(c.execution_quality),
    decidedAt: c.decided_at,
    decision: row.decision,
    token: row.token,
    checkBacks: [...c.check_backs]
      .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at))
      .map((cb, i, all) => {
        const lastSettled = all.map((x) => x.status).lastIndexOf("settled");
        const last = !!o && i === lastSettled;
        return {
          horizon: cb.horizon,
          dueAt: cb.due_at,
          status: cb.status,
          ...(last && o.pnl_pct != null ? { result: signedPct(o.pnl_pct, 1), tone: o.pnl_pct < 0 ? ("loss" as const) : ("win" as const) } : {}),
        };
      }),
  };
}

/** The market block GET /cases/{id} carries; a case served without it shows no rows rather than a guess. */
function marketOf(c: ApiCase): MarketAtDecision {
  const m = c.market;
  if (!m) {
    const tags = c.snapshot.facts.regime_tags;
    return { seenAt: c.snapshot.seen_at, facts: [], regimeTags: Array.isArray(tags) ? tags.map(String) : [], regimeDerived: false };
  }
  return {
    seenAt: m.seen_at,
    facts: m.facts.map((f) => ({ key: f.key, label: f.label, unit: f.unit, value: f.value, source: f.source, knownAt: f.known_at, present: f.status === "present" })),
    regimeTags: m.regime_tags,
    regimeDerived: m.regime_derived,
  };
}

function marginText(key: string, value: number, limit: number): string {
  const d = value - limit;
  if (key.endsWith("_pct")) return `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(1)} pts ${d >= 0 ? "over" : "under"}`;
  const rel = limit !== 0 ? (d / Math.abs(limit)) * 100 : 0;
  return `${rel >= 0 ? "+" : "−"}${Math.abs(rel).toFixed(0)}% ${rel >= 0 ? "over" : "under"}`;
}
