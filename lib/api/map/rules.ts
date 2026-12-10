import { RulePageSchema, RuleSchema, type ApiCase, type ApiRule } from "../schemas";
import { conditionParts, conditionText, factLabel, money } from "./common";
import { watDayTime } from "@/lib/time";
import type { GEdge, GNode } from "@/lib/data/graph";
import type { Rule, RuleStatus, RuleVersion } from "@/lib/types";

export const parseRulePage = (json: unknown) => RulePageSchema.parse(json);
export const parseRule = (json: unknown) => RuleSchema.parse(json);

const STATUS: Record<ApiRule["status"], RuleStatus> = { current: "active", proposed: "proposed", paused: "paused", replaced: "paused", revoked: "paused" };

const effectText = (e: ApiRule["effect"]) => (e.type === "skip" ? "skip" : e.value != null ? `${e.type.replace(/_/g, " ")} ${e.value}` : e.type.replace(/_/g, " "));

/** A Memory row and rule panel from one /v1/rules lineage. Values the API lacks stay null and render as "—". */
export function mapRule(r: ApiRule): Rule {
  const parts = conditionParts(r.condition);
  // Newest version first, as the panel reads versions[0] as the latest.
  const versions: RuleVersion[] = [...r.versions].reverse().map((v) => ({
    version: `v${v.version}`,
    text: v.text,
    knownAt: `${watDayTime(v.known_at)} WAT`,
    promotedBy: v.status === "proposed" ? "gate (proposed)" : v.change ? v.change.change : v.status,
    current: v.status === "current",
    change: v.change ? `${v.change.change[0]!.toUpperCase()}${v.change.change.slice(1)} on ${watDayTime(v.change.at)} WAT` : undefined,
  }));
  return {
    id: r.handle,
    kind: r.kind,
    sentence: r.text,
    scope: r.subject_id ? "Personal" : "Agent",
    status: STATUS[r.status],
    fires7d: r.stats.fires_7d?.length === 7 ? r.stats.fires_7d : null,
    firesTotal: r.stats.fired,
    n: r.evidence_count,
    ci: r.stats.ci ? [r.stats.ci.low, r.stats.ci.high] : null,
    savedUsd: r.stats.saved_usd > 0 ? r.stats.saved_usd : null,
    condition: conditionText(r.condition),
    effect: effectText(r.effect),
    why: `Learned from ${r.evidence_count} settled case${r.evidence_count === 1 ? "" : "s"}.`,
    missedUsd: r.stats.missed_usd,
    dumpsAvoided: r.stats.dumps_avoided,
    runnersMissed: r.stats.runners_missed,
    hitRate: r.stats.hit_rate,
    excess30d: r.stats.excess_30d_pct ?? null,
    pausedNote: r.status === "revoked" ? "Revoked." : r.status === "paused" ? "Paused." : undefined,
    plain: r.stats.fired ? `Fired ${r.stats.fired} times; saved ${money(r.stats.saved_usd)} and missed ${money(r.stats.missed_usd)}.` : "Has not fired on a recorded case yet.",
    fdr: r.stats.q_value ?? null,
    holdout: r.stats.holdout ? { n: r.stats.holdout.n, excess: r.stats.holdout.mean_edge_pct } : null,
    hub: parts[0]?.fact ?? "other",
    createdDay: 0,
    versions,
    evidenceIds: r.evidence,
    synthetic: r.synthetic,
    json: r as unknown as Record<string, unknown>,
  };
}

/** Lookups from a rule version id (what a case's recall cites) to its lineage. */
export interface RuleIndex {
  byVersion: Map<string, { handle: string; text: string; condition: Record<string, unknown> }>;
}

export function ruleIndex(rules: ApiRule[]): RuleIndex {
  const byVersion: RuleIndex["byVersion"] = new Map();
  for (const r of rules) for (const v of r.versions) byVersion.set(v.id, { handle: r.handle, text: v.text, condition: r.condition });
  return { byVersion };
}

/** What the graph needs from a case: a label, the action and the day. Summary rows carry all three. */
export type CaseBrief = Pick<ApiCase, "action" | "instrument" | "decided_at">;

/**
 * Memory graph from rules and their evidence: one hub per fact a rule reads, one node per rule,
 * one node per evidence case (capped per rule so the force layout stays fast).
 */
export function mapGraph(rules: ApiRule[], cases: Map<string, CaseBrief>, perRule = 40): { nodes: GNode[]; edges: GEdge[] } {
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const hubs = new Map<string, number>();
  const seenCase = new Set<string>();
  for (const r of rules) {
    const facts = conditionParts(r.condition).map((p) => p.fact);
    for (const f of facts) {
      if (!hubs.has(f)) {
        hubs.set(f, (hubs.size % 5) + 1);
        nodes.push({ id: `hub:${f}`, type: "hub", label: factLabel(f), plain: `rules that read ${factLabel(f).toLowerCase()}`, dev: f, day: -1, evidence: 0, state: "active", hub: f, slot: hubs.get(f) });
      }
    }
    const rule = mapRule(r);
    nodes.push({
      id: r.handle,
      type: r.kind === "playbook" ? "playbook" : "rule",
      label: r.handle,
      plain: r.text,
      dev: `${conditionText(r.condition)} → ${effectText(r.effect)}`,
      day: 0,
      evidence: r.evidence_count,
      state: r.status === "proposed" ? "review" : r.status === "current" ? "active" : "paused",
      hub: facts[0] ?? "other",
      scope: rule.scope,
      rule,
    });
    for (const f of facts) edges.push({ a: `hub:${f}`, b: r.handle, kind: "signal" });
    for (const id of r.evidence.slice(0, perRule)) {
      const c = cases.get(id);
      if (!seenCase.has(id)) {
        seenCase.add(id);
        nodes.push({ id, type: "case", label: c ? `$${c.instrument.symbol.replace(/^\$/, "")}` : id, plain: c ? `${c.action} ${c.instrument.symbol} on ${watDayTime(c.decided_at)} WAT` : "Evidence case", dev: id, day: 0, evidence: 1, state: "settled" });
      }
      edges.push({ a: id, b: r.handle, kind: "supports" });
    }
  }
  return { nodes, edges };
}
