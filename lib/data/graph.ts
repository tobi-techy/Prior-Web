import { CASES, EXTRA_CASES } from "@/lib/data/cases";
import { CHECKBACKS } from "@/lib/data/checkbacks";
import { ALL_MEMORY } from "@/lib/data/rules";
import type { Case, Decision, Outcome, Rule, SignalHub } from "@/lib/types";

/** Memory graph: signal hubs, rules, playbooks and the cases that are their evidence. */

export type GNodeType = "hub" | "rule" | "playbook" | "case" | "outcome";
export type GState = "review" | "checking" | "active" | "paused" | "settled" | "win" | "loss";
/** What clicking a node opens: the rule's lineage, the case's slide-over, or nothing (a signal). */
export type GOpen = "rule" | "case" | "none";

export interface GNode {
  id: string;
  type: GNodeType;
  /** Short label drawn next to the node. */
  label: string;
  /** Plain-language tooltip line. */
  plain: string;
  /** Developer line: condition, effect or refuser. */
  dev: string;
  /** Days since 21 Nov when this became known (hubs: -1, always there). */
  day: number;
  /** Evidence count, drives size. */
  evidence: number;
  state: GState;
  hub?: SignalHub | string;
  /** Palette slot 1 to 5 for signal hubs. */
  slot?: number;
  scope?: "Personal" | "Network" | "Agent";
  coin?: string;
  rule?: Rule;
  caseRef?: Case;
  /** ISO instant the memory became knowable; the live graph's day is read from it. */
  knownAt?: string;
  /** The record a click opens when it is not the node's own id (an outcome opens its case). */
  refId?: string;
  /** What a click opens, when the source says. Absent means "whatever the node type implies". */
  open?: GOpen;
}

export interface GEdge {
  a: string;
  b: string;
  kind: "signal" | "supports" | "contradicts" | "conflict" | "used" | "settled";
}

export const HUBS: SignalHub[] = ["Holders", "Liquidity", "Deployer", "Age + volume", "Market regime"];
const HUB_PLAIN: Record<SignalHub, string> = {
  Holders: "who owns the coin and how concentrated it is",
  Liquidity: "how much money sits in the trading pool",
  Deployer: "the track record of the wallet that created the coin",
  "Age + volume": "how old the coin is and how fast trading is moving",
  "Market regime": "what SOL and the wider market are doing that day",
};

/** Real cases and the memory they are evidence for. */
const REAL_LINKS: Record<string, { rule: string; supports: boolean }> = {
  case_8f3a21: { rule: "R-14", supports: false },
  case_2a91c4: { rule: "P-02", supports: true },
  case_4b10e7: { rule: "R-09", supports: true },
  case_7d02f1: { rule: "R-22", supports: true },
  case_b0e1d3: { rule: "R-11", supports: true },
  case_c58a02: { rule: "P-02", supports: true },
  case_d91f6e: { rule: "R-17", supports: false },
  case_e3c7b9: { rule: "R-14", supports: false },
  case_f40a5c: { rule: "P-02", supports: true },
  case_6c19e0: { rule: "P-02", supports: true },
  case_7d0a52: { rule: "P-02", supports: true },
};

const COINS: [string, string][] = [["bome", "BOME"], ["bonk", "BONK"], ["fartcoin", "FARTCOIN"], ["goat", "GOAT"], ["mew", "MEW"], ["moodeng", "MOODENG"], ["pnut", "PNUT"], ["popcat", "POPCAT"], ["wif", "WIF"]];
const MONTH_DAY = (d: number) => (d < 10 ? `${21 + Math.floor(d)} Nov` : `${Math.floor(d) - 9} Dec`);
const WD = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

function caseDay(c: Case): number {
  const m = /2026-(\d\d)-(\d\d) (\d+):(\d\d) (AM|PM)/.exec(c.decidedAt);
  if (!m) return 12;
  const [, mo, dd, hh, mi, ap] = m;
  const h = (Number(hh) % 12) + (ap === "PM" ? 12 : 0);
  const day = mo === "11" ? Number(dd) - 21 : Number(dd) + 9;
  return day + (h + Number(mi) / 60) / 24;
}

const verbOf = (s: string) => s.replace(/^(\w+?)(e?s)\b/, (_, w: string, suf: string) => (w === "Halv" ? "Halve" : suf === "es" && /(x|sh|ch)$/.test(w) ? w : w + (suf === "es" ? "e" : ""))).replace(/^\w/, (x) => x.toLowerCase());

function money(r: Rule) {
  return r.savedUsd ? (r.kind === "playbook" ? `$${r.savedUsd} ahead of SOL` : `saved $${r.savedUsd}`) : r.status === "proposed" ? "not armed yet" : "no saving yet";
}

function buildGraph() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const pendingRules = new Set(CHECKBACKS.filter((c) => c.status !== "Settled").map((c) => c.decidedBy.handle.split(":")[1]));

  HUBS.forEach((h, i) => nodes.push({ id: `hub:${h}`, type: "hub", label: h.toUpperCase(), plain: `Signal: ${h}. Reads ${HUB_PLAIN[h]}.`, dev: `signal_group=${h.toLowerCase().replace(/ \+ /g, "_").replace(/ /g, "_")}`, day: -1, evidence: 0, state: "active", hub: h, slot: i + 1 }));

  for (const r of ALL_MEMORY) {
    const state: GState = r.status === "proposed" ? "review" : r.status === "paused" ? "paused" : pendingRules.has(r.id) ? "checking" : "active";
    const kind = r.kind === "playbook" ? "Playbook" : "Rule";
    const cur = r.versions[0]?.version ?? "v1";
    nodes.push({
      id: r.id, type: r.kind === "playbook" ? "playbook" : "rule", label: r.id, rule: r, scope: r.scope, hub: r.hub,
      plain: `${kind} ${r.id}: ${verbOf(r.sentence)}. Based on ${r.n} cases, ${money(r)}.`,
      dev: `${r.id} ${cur} · ${r.condition} → ${r.effect}`,
      day: r.createdDay, evidence: r.n, state,
    });
    edges.push({ a: r.id, b: `hub:${r.hub}`, kind: "signal" });
  }

  const caseNode = (c: Case, ruleId: string, supports: boolean, day: number) => {
    const verb = c.decision === "Skip" ? "skipped" : c.decision === "Sized down" ? "bought smaller" : "bought";
    const res =
      c.outcome === "Checking back" ? "Still checking back" : c.outcome === "Win" ? `Won $${c.pnlUsd}` : c.outcome === "Loss" ? `Lost $${Math.abs(c.pnlUsd ?? 0)}` : c.outcome === "Dump avoided" ? `Avoided a $${Math.abs(c.pnlUsd ?? 0)} drop` : `Missed $${c.pnlUsd} of upside`;
    nodes.push({
      id: c.id, type: "case", label: `$${c.token}`, coin: c.coin, caseRef: c,
      plain: `$${c.token}, ${verb} ${MONTH_DAY(day)}. ${res}. ${supports ? "Supports" : "Counts against"} ${ruleId}.`,
      dev: `${c.id} · ${c.decision.toLowerCase()} · ${c.outcome.toLowerCase()}${c.pnlUsd != null ? ` · pnl_usd=${c.pnlUsd}` : ""}`,
      day, evidence: 1, state: c.needsReview ? "review" : c.state === "checking_back" ? "checking" : "settled",
    });
    edges.push({ a: c.id, b: ruleId, kind: supports ? "supports" : "contradicts" });
    if (c.outcome !== "Checking back") {
      const won = c.outcome === "Win" || c.outcome === "Dump avoided";
      nodes.push({
        id: `outcome:${c.id}`, type: "outcome", label: c.outcome, refId: c.id, open: "case",
        plain: `${res}. Settles what ${ruleId} read in this case.`,
        dev: `${c.id} · ${c.outcome.toLowerCase()}${c.pnlUsd != null ? ` · pnl_usd=${c.pnlUsd}` : ""}`,
        day, evidence: 1, state: won ? "win" : "loss",
      });
      edges.push({ a: `outcome:${c.id}`, b: c.id, kind: "settled" });
    }
  };

  for (const c of [...CASES, ...EXTRA_CASES]) {
    const l = REAL_LINKS[c.id];
    if (l) caseNode(c, l.rule, l.supports, caseDay(c));
  }

  // Older settled evidence, spread by each rule's evidence count.
  const generated: Case[] = [];
  const pool = ALL_MEMORY.filter((r) => r.status !== "proposed" || r.id === "R-21");
  const total = pool.reduce((a, r) => a + r.n + 4, 0);
  for (let i = 0; i < 46; i++) {
    let p = rnd() * total;
    let r = pool[0]!;
    for (const x of pool) {
      p -= x.n + 4;
      if (p <= 0) {
        r = x;
        break;
      }
    }
    const supports = rnd() < 0.8;
    const [coin, token] = COINS[Math.floor(rnd() * COINS.length)]!;
    const skipRule = r.effect === "skip";
    const decision: Decision = r.effect.startsWith("size") ? "Sized down" : skipRule ? "Skip" : "Buy";
    const outcome: Outcome = skipRule ? (supports ? "Dump avoided" : "Runner missed") : supports ? "Win" : "Loss";
    const day = Math.min(12.3, r.createdDay + 0.3 + rnd() * (12 - r.createdDay));
    const size = [30, 40, 50, 60, 80, 100][Math.floor(rnd() * 6)]!;
    const amt = Math.round(size * (0.06 + rnd() * 0.6));
    const id = `case_${Math.floor(rnd() * 16777215).toString(16).padStart(6, "0")}`;
    const hh = Math.floor((day % 1) * 24);
    const mm = Math.floor(rnd() * 60);
    const d = Math.floor(day);
    const date = d < 10 ? `11-${21 + d}` : `12-0${d - 9}`;
    const c: Case = {
      id, coin, token, subject: ["wallet_7xk", "wallet_2qd", "wallet_9mb", "wallet_4hn", "wallet_3vc"][Math.floor(rnd() * 5)]!, strategy: "launch",
      decision, outcome, pnlUsd: outcome === "Win" || outcome === "Runner missed" ? amt : -amt, counterfactual: skipRule, sizeUsd: skipRule ? null : size,
      seenAt: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
      decidedAt: `${WD[d % 7]} 2026-${date} ${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"} WAT (UTC+01:00)`,
      needsReview: false, state: "settled",
    };
    generated.push(c);
    caseNode(c, r.id, supports, day);
  }

  edges.push({ a: "R-22", b: "P-05", kind: "conflict" });

  // Hub evidence = sum of its rules.
  for (const h of nodes.filter((n) => n.type === "hub")) {
    const rs = nodes.filter((n) => n.hub === h.hub && n.type !== "hub" && n.type !== "case");
    h.evidence = rs.reduce((a, r) => a + r.evidence, 0);
    h.plain = `${h.plain} ${rs.length} rules and playbooks use it, from ${h.evidence} cases.`;
  }
  return { nodes, edges, generated };
}

const G = buildGraph();
export const GRAPH_NODES = G.nodes;
export const GRAPH_EDGES = G.edges;
/** Cases that exist only as graph evidence, so their slide-over can open. */
export const GRAPH_CASES = G.generated;
