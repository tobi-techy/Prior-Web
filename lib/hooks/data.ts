"use client";

/**
 * One hook per screen. In live mode each reads the Prior API through SWR (seeded by the server
 * prefetch) and maps it to the console's types; in sample mode it returns the bundled sample.
 * Live mode never falls back to sample data: no answer means a loading, empty or error state.
 *
 * Sorting, searching and paging belong to the API: the Cases list sends sort= and q= and follows
 * the opaque cursor it gets back, and the check-backs list reads joined rows whose moves, excess
 * return and dollar effect the API computed. Nothing in these hooks recomputes an API number.
 */
import { useMemo } from "react";
import useSWRInfinite from "swr/infinite";
import { GRAPH_CASE_LIMIT, isLive } from "@/lib/api/config";
import { mapCaseDetail, mapCase } from "@/lib/api/map/cases";
import { mapCheckBacksJoined } from "@/lib/api/map/checkbacks";
import { mapEval } from "@/lib/api/map/evals";
import { mapHealth } from "@/lib/api/map/health";
import { lastUsedByKey, mapKey, mapUsage } from "@/lib/api/map/keys";
import { mapOverview } from "@/lib/api/map/overview";
import { mapMemoryGraph, type MemoryGraphData } from "@/lib/api/map/memory-graph";
import { mapRule, ruleIndex } from "@/lib/api/map/rules";
import { mapSubject } from "@/lib/api/map/subjects";
import { mapWhoAmI } from "@/lib/api/map/whoami";
import { mapPriceSources } from "@/lib/api/map/adapters";
import { mapEvalRun, mapUsageSummary } from "@/lib/api/map/usage";
import { key, type CaseSort, type CaseOrderRaw, type CasesPageRaw, type CheckBacksRaw, type EvalRaw, type HealthData, type KeysData, type MemoryGraphRaw, type OverviewRaw, type RulesRaw, type SimilarRaw, type TraceRaw, type SubjectsRaw, type WhoAmIRaw, type Fetched, type AdaptersRaw, type EvalRunsRaw, type UsageSummaryRaw } from "@/lib/api/resources";
import { AGENTS } from "@/lib/data/agents";
import { CASES, caseDetailFor } from "@/lib/data/cases";
import { CHECKBACKS } from "@/lib/data/checkbacks";
import { SAMPLE_EVAL } from "@/lib/data/evals";
import { GRAPH_EDGES, GRAPH_NODES } from "@/lib/data/graph";
import { KEYS } from "@/lib/data/keys";
import { findCase } from "@/lib/data/lookup";
import { OVERVIEW, SAMPLE_KPIS } from "@/lib/data/overview";
import { RULES } from "@/lib/data/rules";
import { SUBJECTS } from "@/lib/data/subjects";
import { VENUES } from "@/lib/data/venues";
import type { ApiCase } from "@/lib/api/schemas";
import { useConsole } from "@/lib/state/console-context";
import { asOfToIso } from "@/lib/time";
import type { Account, ApiKey, Case, CaseDetail, CheckBack, EvalReport, EvalRunRow, HealthStatus, OverviewData, OverviewRange, PriceSource, Resource, Rule, Subject, UsageRow, UsageSummary } from "@/lib/types";
import { errorText, fetcher, SWR_DEFAULTS, useLive } from "./live";

const sample = <T,>(data: T): Resource<T> => ({ data, isSample: true, loading: false, error: null });

/** Shapes an SWR answer as a Resource, mapping its data once per fetch. */
function useMapped<Raw, T>(k: string | null, map: (raw: Raw, at: number) => T, opts?: Parameters<typeof useLive>[1]): Resource<T> {
  const r = useLive<Raw>(k, opts);
  const data = useMemo(() => (r.data ? map(r.data.data, r.data.at) : undefined), [r.data, map]);
  return { data, isSample: false, loading: r.isLoading, error: errorText(r.error), retry: () => void r.mutate() };
}

const useAsOfIso = () => asOfToIso(useConsole().asOf);

/* ---------- mappers bound once, so useMemo sees stable functions ---------- */
const toOverview = (o: OverviewRaw) => mapOverview(o);
const toCaseRows = (c: CaseOrderRaw) => c.items.map(mapCase);
const toRules = (rs: RulesRaw) => rs.map(mapRule);
const toSubjects = (ss: SubjectsRaw) => ss.map(mapSubject);
const toEval = (e: EvalRaw) => (e ? mapEval(e) : null);
const toHealth = (h: HealthData) => mapHealth(h);
const toAccount = (w: WhoAmIRaw) => mapWhoAmI(w);
const toKeys = (k: KeysData) => {
  const used = lastUsedByKey(k.usage);
  return k.keys.map((row) => mapKey(row, used.get(row.id) ?? null));
};
const toUsage = (k: KeysData) => k.usage.map(mapUsage);
const toSources = (rows: AdaptersRaw) => mapPriceSources(rows);
const toEvalRuns = (rows: EvalRunsRaw) => rows.map(mapEvalRun);
const toUsageSummary = (s: UsageSummaryRaw) => (s ? mapUsageSummary(s) : null);

/** Sorts and filters bundled sample rows the way the API would, for sample mode only. A cutoff hides the rows decided after it, as the sample banner promises. */
function sampleCases(sort: CaseSort, q: string, asOf: string): Case[] {
  const needle = q.trim().toLowerCase();
  const cutoff = asOf ? Date.parse(asOf) : null;
  const visible = cutoff == null ? CASES : CASES.filter((c) => Date.parse(c.decidedAt) <= cutoff);
  const rows = needle ? visible.filter((c) => `${c.id} ${c.coin} ${c.token} ${c.subject}`.toLowerCase().includes(needle)) : [...visible];
  const by = (a: number | null | undefined, b: number | null | undefined) => (b ?? -Infinity) - (a ?? -Infinity);
  switch (sort) {
    case "decided_at_asc":
      return rows.sort((a, b) => (a.decidedAt < b.decidedAt ? -1 : 1));
    case "pnl_desc":
      return rows.sort((a, b) => by(a.pnlUsd, b.pnlUsd));
    case "pnl_asc":
      return rows.sort((a, b) => -by(a.pnlUsd, b.pnlUsd));
    case "excess_desc":
      return rows.sort((a, b) => by(a.excessPct, b.excessPct));
    case "excess_asc":
      return rows.sort((a, b) => -by(a.excessPct, b.excessPct));
    default:
      return rows.sort((a, b) => (a.decidedAt < b.decidedAt ? 1 : -1));
  }
}

/* ---------- screens ---------- */

export function useOverview(range: OverviewRange = "30d"): Resource<OverviewData> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.overview(range, asOf) : null, toOverview);
  return isLive ? live : sample({ ...OVERVIEW, kpis: SAMPLE_KPIS[range] });
}

/** The API key, its agent, owner, plan and server version. Mapped once per answer; the proxy and this hook both hold it for a minute. */
export function useWhoAmI(): Resource<Account> {
  const live = useMapped<WhoAmIRaw, Account>(isLive ? key.whoami() : null, toAccount, { dedupingInterval: 60_000, refreshInterval: 60_000 });
  return isLive ? live : { data: undefined, isSample: true, loading: false, error: null };
}

/**
 * The name of the agent this console is acting as: in live mode the agent behind the key (the active
 * agent's session key in multi mode), from GET /v1/whoami; the sample agent only in sample mode.
 */
export function useAgentName(): string {
  const who = useWhoAmI().data;
  if (!isLive) return AGENTS[0]!.name;
  return who ? who.agentName || who.agentId : "your agent";
}

export interface CasesPage {
  rows: Case[];
  /** Rows matching the same sort and search on the server, across every page. */
  total: number | null;
}

/**
 * The Cases table: one server-sorted, server-searched page at a time, following the API's cursor.
 * `loadMore` asks for the next page; a query or sort change starts again from the first page.
 */
export function useCasesList(sort: CaseSort, q: string): Resource<CasesPage> & { hasMore: boolean; loadMore: () => void } {
  const asOf = useAsOfIso();
  const query = q.trim();
  const sw = useSWRInfinite<Fetched<CasesPageRaw>>(
    (index, prev: Fetched<CaseOrderRaw> | null) => {
      if (!isLive) return null;
      if (index > 0 && !prev?.data.next_cursor) return null;
      return key.casesPage(sort, query, index === 0 ? "" : (prev?.data.next_cursor ?? ""), asOf);
    },
    (k: string) => fetcher(k) as Promise<Fetched<CasesPageRaw>>,
    { ...SWR_DEFAULTS, dedupingInterval: 5_000 },
  );
  const data = useMemo(() => (sw.data ? { rows: sw.data.flatMap((p) => p.data.items.map(mapCase)), total: sw.data[0]?.data.total ?? null } : undefined), [sw.data]);
  const hasMore = !!sw.data?.at(-1)?.data.next_cursor;
  const loadMore = () => void sw.setSize(sw.size + 1);
  if (!isLive) {
    const rows = sampleCases(sort, query, asOf);
    return { data: { rows, total: rows.length }, isSample: true, loading: false, error: null, hasMore: false, loadMore: () => {} };
  }
  return { data, isSample: false, loading: sw.isLoading, error: errorText(sw.error), retry: () => void sw.mutate(), hasMore, loadMore };
}

/** Newest cases as summary rows: one fetch for the command palette and the check-back panel's neighbours. */
export function useCases(enabled = true): Resource<Case[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive && enabled ? key.caseOrder(asOf) : null, toCaseRows);
  return isLive ? live : sample(CASES);
}

/** Every case id in the API's default order, for stepping through the slide-over. */
export function useCaseOrder(enabled = true): string[] | undefined {
  const asOf = useAsOfIso();
  const r = useLive<CaseOrderRaw>(isLive && enabled ? key.caseOrder(asOf) : null);
  return useMemo(() => r.data?.data.items.map((c) => c.id), [r.data]);
}

/** Raw rules (live only), for the rule index a case detail needs. */
function useRawRules(enabled = true) {
  const asOf = useAsOfIso();
  return useLive<RulesRaw>(isLive && enabled ? key.rules(asOf) : null);
}

export function useRules(enabled = true): Resource<Rule[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive && enabled ? key.rules(asOf) : null, toRules);
  return isLive ? live : sample(RULES);
}

/** The two lists the check-backs screen reads, each in the order the API returned it. */
export interface CheckBackLists {
  pending: CheckBack[];
  settled: CheckBack[];
  /** Pending first, then settled: the server's own order inside each list, never re-sorted here. */
  all: CheckBack[];
  /** True when the API had another page of either list. */
  more: boolean;
}

/**
 * Check-backs straight from GET /v1/checkbacks?view=joined: one fetch per status, so the order is the
 * API's own (due_at_asc while open, known_at_desc once settled) and every move, excess return and
 * dollar effect on the screen is the number the API computed for that check-back.
 */
export function useCheckBacks(enabled = true): Resource<CheckBackLists> {
  const asOf = useAsOfIso();
  const pending = useLive<CheckBacksRaw>(isLive && enabled ? key.checkbacks("pending", asOf) : null);
  const settled = useLive<CheckBacksRaw>(isLive && enabled ? key.checkbacks("settled", asOf) : null);
  const data = useMemo(() => {
    if (!pending.data || !settled.data) return undefined;
    const open = mapCheckBacksJoined(pending.data.data.items, pending.data.at);
    const done = mapCheckBacksJoined(settled.data.data.items, settled.data.at);
    const seen = new Set<string>();
    const all = [...open, ...done].filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
    return { pending: open, settled: done, all, more: !!pending.data.data.next_cursor || !!settled.data.data.next_cursor } satisfies CheckBackLists;
  }, [pending.data, settled.data]);
  if (!isLive) {
    const open = CHECKBACKS.filter((c) => c.status !== "Settled");
    const done = CHECKBACKS.filter((c) => c.status === "Settled");
    return { data: { pending: open, settled: done, all: CHECKBACKS, more: false }, isSample: true, loading: false, error: null };
  }
  return {
    data,
    isSample: false,
    loading: pending.isLoading || settled.isLoading,
    error: errorText(pending.error ?? settled.error),
    retry: () => (void pending.mutate(), void settled.mutate()),
  };
}

const SAMPLE_MEMORY_GRAPH: MemoryGraphData = {
  nodes: GRAPH_NODES,
  edges: GRAPH_EDGES,
  counts: {
    rules: GRAPH_NODES.filter((n) => n.type === "rule" || n.type === "playbook").length,
    cases: GRAPH_NODES.filter((n) => n.type === "case").length,
    outcomes: GRAPH_NODES.filter((n) => n.type === "outcome").length,
  },
  truncated: false,
  asOf: "",
};

/**
 * The memory picture from GET /v1/memory/graph: the rules, evidence cases and settled outcomes the
 * API could see at the console's as-of, so changing the scrubber really does redraw a different past.
 */
export function useMemoryGraph(limit = GRAPH_CASE_LIMIT): Resource<MemoryGraphData> {
  const asOf = useAsOfIso();
  const live = useMapped<MemoryGraphRaw, MemoryGraphData>(isLive ? key.memoryGraph(asOf, limit) : null, mapMemoryGraph);
  return isLive ? live : sample(SAMPLE_MEMORY_GRAPH);
}

export function useSubjects(): Resource<Subject[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.subjects(asOf) : null, toSubjects);
  return isLive ? live : sample(SUBJECTS);
}

export function useEvalReport(): Resource<EvalReport | null> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.evalLatest(asOf) : null, toEval);
  return isLive ? live : sample(SAMPLE_EVAL);
}

export function useKeys(): Resource<ApiKey[]> {
  const live = useMapped(isLive ? key.keys() : null, toKeys);
  return isLive ? live : sample(KEYS);
}

export function useUsage(): Resource<UsageRow[]> {
  const live = useMapped(isLive ? key.keys() : null, toUsage);
  return isLive ? live : sample([]);
}

/** API health for the top bar. Polls every 30s, never while the tab is hidden (SWR default). */
export function useHealth(): Resource<HealthStatus> {
  const live = useMapped(isLive ? key.health() : null, toHealth, { refreshInterval: 30_000, refreshWhenHidden: false, refreshWhenOffline: false });
  return isLive ? live : { data: undefined, isSample: true, loading: false, error: null };
}

/** The venue catalogue (Jupiter, Phoenix, ...) is sample data only. No API route lists venues, so live mode shows none. */
export const useVenues = () => ({ data: isLive ? [] : VENUES, isSample: !isLive });

/** Price sources the check-backs read, from GET /v1/adapters, grouped by host. Live only. */
export function usePriceSources(): Resource<PriceSource[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.adapters(asOf) : null, toSources);
  return isLive ? live : { data: undefined, isSample: true, loading: false, error: null };
}

/** Past eval runs from GET /v1/evals, newest first as the API sends them. Live only. */
export function useEvalRuns(): Resource<EvalRunRow[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.evalRuns(asOf) : null, toEvalRuns);
  return isLive ? live : { data: undefined, isSample: true, loading: false, error: null };
}

/** This month's cases against the plan, from GET /v1/usage/summary. Null data means the API has no summary route yet. */
export function useUsageSummary(): Resource<UsageSummary | null> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.usageSummary(asOf) : null, toUsageSummary);
  return isLive ? live : { data: undefined, isSample: true, loading: false, error: null };
}

export interface SetupProgress {
  /** Steps done of `total`, or null while the answers are loading. */
  done: number | null;
  total: number;
  keyReady: boolean;
  firstCase: boolean;
  firstCheckBack: boolean;
}

/**
 * Getting-started progress. Live: the key works (whoami answered), the agent has a case (whoami
 * cases), and a check-back has settled (GET /v1/checkbacks?status=settled). Sample: the demo's 2 of 4.
 */
export function useSetupProgress(): SetupProgress {
  const who = useWhoAmI();
  const settled = useLive<CheckBacksRaw>(isLive ? key.checkbacks("settled", "") : null, { dedupingInterval: 60_000 });
  if (!isLive) return { done: 2, total: 4, keyReady: true, firstCase: true, firstCheckBack: false };
  const keyReady = !!who.data;
  const firstCase = (who.data?.agentCases ?? 0) > 0;
  const firstCheckBack = (settled.data?.data.items.length ?? 0) > 0;
  const loading = !who.data || !settled.data;
  return { done: loading ? null : [keyReady, firstCase, firstCheckBack].filter(Boolean).length, total: 3, keyReady, firstCase, firstCheckBack };
}

/* ---------- slide-over panels ---------- */

/** Case panel: the case carries its stored replay. Opening it does not recompute the audit. */
export function useCaseDetail(id: string | null): Resource<CaseDetail> & { order: string[] } {
  const asOf = useAsOfIso();
  const c = useLive<ApiCase>(isLive && id ? key.case(id, asOf) : null);
  const similar = useLive<SimilarRaw>(isLive && id ? key.caseSimilar(id, asOf) : null);
  const trace = useLive<TraceRaw>(isLive && id ? key.caseTrace(id) : null);
  const rules = useRawRules(!!id);
  const liveOrder = useCaseOrder(!!id);
  // Live mode steps through the API's own order only; the sample ids never stand in while it loads.
  const order = useMemo(() => (isLive ? (liveOrder ?? []) : CASES.map((x) => x.id)), [liveOrder]);
  const data = useMemo(() => {
    if (!isLive) {
      if (!id) return undefined;
      return caseDetailFor(findCase(id) ?? CASES.find((x) => x.id === "case_8f3a21")!);
    }
    if (!c.data) return undefined;
    return mapCaseDetail(
      c.data.data,
      ruleIndex(rules.data?.data ?? []),
      similar.data?.data ?? null,
      trace.data?.data ?? null,
    );
  }, [id, c.data, rules.data, similar.data, trace.data]);
  if (!isLive) return { data, isSample: true, loading: false, error: null, order };
  return { data, isSample: false, loading: c.isLoading, error: errorText(c.error), order };
}
