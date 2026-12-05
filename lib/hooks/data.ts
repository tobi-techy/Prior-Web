"use client";

/**
 * One hook per screen. In live mode each reads the Prior API through SWR (seeded by the server
 * prefetch) and maps it to the console's types; in sample mode it returns the bundled sample.
 * Live mode never falls back to sample data: no answer means a loading, empty or error state.
 */
import { useMemo } from "react";
import { isLive } from "@/lib/api/config";
import { mapCaseDetail, mapCase, newestFirst } from "@/lib/api/map/cases";
import { mapCheckBacks } from "@/lib/api/map/checkbacks";
import { mapEval } from "@/lib/api/map/evals";
import { mapHealth } from "@/lib/api/map/health";
import { lastUsedByKey, mapKey, mapUsage } from "@/lib/api/map/keys";
import { mapOverview } from "@/lib/api/map/overview";
import { mapGraph, mapRule, ruleIndex } from "@/lib/api/map/rules";
import { mapSubject } from "@/lib/api/map/subjects";
import { key, type CasesRaw, type EvalRaw, type HealthData, type KeysData, type OverviewRaw, type ReplayRaw, type RulesRaw, type SubjectsRaw } from "@/lib/api/resources";
import type { ApiCase } from "@/lib/api/schemas";
import { CASES, caseDetailFor } from "@/lib/data/cases";
import { CHECKBACKS } from "@/lib/data/checkbacks";
import { SAMPLE_EVAL } from "@/lib/data/evals";
import { GRAPH_EDGES, GRAPH_NODES, type GEdge, type GNode } from "@/lib/data/graph";
import { KEYS } from "@/lib/data/keys";
import { findCase } from "@/lib/data/lookup";
import { OVERVIEW, SAMPLE_KPIS } from "@/lib/data/overview";
import { RULES } from "@/lib/data/rules";
import { SUBJECTS } from "@/lib/data/subjects";
import { VENUES } from "@/lib/data/venues";
import { useConsole } from "@/lib/state/console-context";
import { asOfToIso } from "@/lib/time";
import type { ApiKey, Case, CaseDetail, CheckBack, EvalReport, HealthStatus, OverviewData, OverviewRange, Resource, Rule, Subject, UsageRow } from "@/lib/types";
import { errorText, useLive } from "./live";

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
const toCases = (cs: CasesRaw) => newestFirst(cs).map(mapCase);
const toRules = (rs: RulesRaw) => rs.map(mapRule);
const toSubjects = (ss: SubjectsRaw) => ss.map(mapSubject);
const toEval = (e: EvalRaw) => (e ? mapEval(e) : null);
const toHealth = (h: HealthData) => mapHealth(h);
const toKeys = (k: KeysData) => {
  const used = lastUsedByKey(k.usage);
  return k.keys.map((row) => mapKey(row, used.get(row.id) ?? null));
};
const toUsage = (k: KeysData) => k.usage.map(mapUsage);

export function useOverview(range: OverviewRange = "7d"): Resource<OverviewData> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive ? key.overview(range, asOf) : null, toOverview);
  return isLive ? live : sample({ ...OVERVIEW, kpis: SAMPLE_KPIS[range] });
}

export function useCases(enabled = true): Resource<Case[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive && enabled ? key.cases(asOf) : null, toCases);
  return isLive ? live : sample(CASES);
}

/** Raw cases (live only), for joins: check-backs, graph labels, panel stepping. */
function useRawCases(enabled = true) {
  const asOf = useAsOfIso();
  return useLive<CasesRaw>(isLive && enabled ? key.cases(asOf) : null);
}
function useRawRules(enabled = true) {
  const asOf = useAsOfIso();
  return useLive<RulesRaw>(isLive && enabled ? key.rules(asOf) : null);
}

/** enabled=false skips the fetch (panels that are closed). */
export function useRules(enabled = true): Resource<Rule[]> {
  const asOf = useAsOfIso();
  const live = useMapped(isLive && enabled ? key.rules(asOf) : null, toRules);
  return isLive ? live : sample(RULES);
}

export function useCheckBacks(enabled = true): Resource<CheckBack[]> {
  const cases = useRawCases(enabled);
  const rules = useRawRules(enabled);
  const data = useMemo(() => {
    if (!cases.data || !rules.data) return undefined;
    return mapCheckBacks(newestFirst(cases.data.data), ruleIndex(rules.data.data), cases.data.at);
  }, [cases.data, rules.data]);
  if (!isLive) return sample(CHECKBACKS);
  return { data, isSample: false, loading: cases.isLoading || rules.isLoading, error: errorText(cases.error ?? rules.error), retry: () => (void cases.mutate(), void rules.mutate()) };
}

export function useMemoryGraph(): Resource<{ nodes: GNode[]; edges: GEdge[] }> {
  const cases = useRawCases();
  const rules = useRawRules();
  const data = useMemo(() => {
    if (!cases.data || !rules.data) return undefined;
    return mapGraph(rules.data.data, new Map(cases.data.data.map((c) => [c.id, c] as [string, ApiCase])));
  }, [cases.data, rules.data]);
  if (!isLive) return sample({ nodes: GRAPH_NODES, edges: GRAPH_EDGES });
  return { data, isSample: false, loading: cases.isLoading || rules.isLoading, error: errorText(cases.error ?? rules.error) };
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

/** Adapters has no matching endpoint (GET /v1/adapters lists price sources, not venues): sample in both modes, marked Preview when live. */
export const useVenues = () => ({ data: VENUES, isSample: !isLive, preview: isLive });

/* ---------- slide-over panels ---------- */

/** Case panel: the case and its replay in parallel, plus the rule lineages to name recalled versions. */
export function useCaseDetail(id: string | null): Resource<CaseDetail> & { order: string[] } {
  const asOf = useAsOfIso();
  const c = useLive<ApiCase>(isLive && id ? key.case(id, asOf) : null);
  const replay = useLive<ReplayRaw>(isLive && id ? key.replay(id) : null, { dedupingInterval: 60_000 });
  const rules = useRawRules(!!id);
  const cases = useRawCases(!!id);
  const order = useMemo(() => (cases.data ? newestFirst(cases.data.data).map((x) => x.id) : CASES.map((x) => x.id)), [cases.data]);
  const data = useMemo(() => {
    if (!isLive) {
      if (!id) return undefined;
      return caseDetailFor(findCase(id) ?? CASES.find((x) => x.id === "case_8f3a21")!);
    }
    if (!c.data) return undefined;
    return mapCaseDetail(c.data.data, replay.data?.data ?? null, ruleIndex(rules.data?.data ?? []));
  }, [id, c.data, replay.data, rules.data]);
  if (!isLive) return { data, isSample: true, loading: false, error: null, order };
  return { data, isSample: false, loading: c.isLoading, error: errorText(c.error), order };
}
