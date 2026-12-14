"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { GRAPH_CASE_LIMIT } from "@/lib/api/config";
import { asOfToDay, dayLabel, dayToAsOf, SPAN_DAYS } from "@/lib/as-of";
import { GRAPH_EDGES, GRAPH_NODES, type GEdge, type GNode, type GState } from "@/lib/data/graph";
import { Dropdown } from "./dropdown";
import { useConsole } from "@/lib/state/console-context";
import { useViewMode } from "@/lib/view-mode";

/* ---------- time ---------- */

const DAY_MS = 86_400_000;
const DAY_BASE = Date.parse("2026-11-21T00:00:00+01:00");
const WAT = "Africa/Lagos";
const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: WAT });
const hourFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: WAT });
const shortStamp = (ms: number) => dayFmt.format(ms);
const longStamp = (ms: number) => `${hourFmt.format(ms)} WAT`;

/** The instant a node became knowable. Live nodes carry it; the sample's nodes carry a day offset. */
const at = (n: GNode) => {
  const t = n.knownAt ? Date.parse(n.knownAt) : NaN;
  return Number.isNaN(t) ? DAY_BASE + Math.max(0, n.day) * DAY_MS : t;
};

/* ---------- what the graph is made of ---------- */

/** How a case sits against the rule that read it: for it, or against it. */
type Side = "for" | "against";

interface Dot {
  node: GNode;
  at: number;
  side: Side;
  outcome?: GNode;
}

interface Hub {
  node: GNode;
  signals: GNode[];
  dots: Dot[];
  older: number;
}

interface Picture {
  hubs: Hub[];
  loose: { dots: Dot[]; older: number };
}

const HUB_CAP = 120;
const LOOSE_CAP = 90;

const STATE_WORD: Record<GState, string> = { review: "Proposed", checking: "Checking back", active: "Active", paused: "Paused", settled: "Settled", win: "Won", loss: "Lost" };
const RANK: Record<string, number> = { review: 0, checking: 1, active: 2, paused: 3, settled: 4, win: 4, loss: 4 };

/** Long floats from a condition read as noise in a small label; keep the meaning, drop the digits. */
const tidy = (text: string) =>
  text
    .replace(/\([^)]*\)/g, " ")
    .replace(/\d+\.\d{3,}/g, (m) => Number(m).toLocaleString("en-US", { maximumFractionDigits: 2 }))
    .replace(/\s+/g, " ")
    .trim();

/** SVG text has no ellipsis, so a label is cut to the room it has. */
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

const millions = (text: string) =>
  text.replace(/\d[\d,]{6,}(\.\d+)?/g, (m) => {
    const v = Number(m.replace(/,/g, ""));
    if (!Number.isFinite(v)) return m;
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
    return m;
  });

/** A rule named by what it does: the state word and the evidence sentence carry no meaning in a label. */
const shortRule = (text: string) =>
  clip(
    millions(
      tidy(text)
        .replace(/^(proposed|active|paused|checking back|settled|watching)\s+/i, "")
        .replace(/\bevidence:.*$/i, "")
        .replace(/\.?\s*(not |never )?promoted\.?$/i, "")
        .trim(),
    ),
    42,
  );

const sideOf = (kinds: Set<string>, outcome?: GNode): Side => {
  if (kinds.has("supports")) return "for";
  if (kinds.has("contradicts")) return "against";
  return outcome?.state === "loss" ? "against" : "for";
};

/**
 * Read the graph into hubs: one per rule and playbook, each holding the signals it reads and the
 * cases that are its evidence. Nothing here is a simulation — a case belongs to the hub whose rule
 * read it, and it keeps its date, so the same memory always draws the same picture.
 */
function buildPicture(nodes: GNode[], edges: GEdge[]): Picture {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const outcomeOf = new Map<string, GNode>();
  for (const n of nodes) if (n.type === "outcome" && n.refId) outcomeOf.set(n.refId, n);

  const signalsOf = new Map<string, string[]>();
  const rulesOf = new Map<string, string[]>();
  const add = (m: Map<string, string[]>, k: string, v: string) => {
    const list = m.get(k);
    if (!list) m.set(k, [v]);
    else if (!list.includes(v)) list.push(v);
  };
  for (const e of edges) {
    if (e.kind !== "signal") continue;
    const a = byId.get(e.a);
    const b = byId.get(e.b);
    if (!a || !b) continue;
    const [sig, rule] = a.type === "hub" ? [a, b] : [b, a];
    if (sig.type !== "hub" || (rule.type !== "rule" && rule.type !== "playbook")) continue;
    add(signalsOf, rule.id, sig.id);
    add(rulesOf, sig.id, rule.id);
  }

  // Which rule each case is evidence for, and in what way. The API writes a case's support against
  // the signal it moved rather than the rule, so a support edge is credited to every rule reading it.
  const links = new Map<string, Map<string, Set<string>>>();
  const cited = new Set<string>();
  const cite = (rule: string, id: string, kind: string) => {
    cited.add(id);
    const byCase = links.get(rule) ?? new Map<string, Set<string>>();
    const kinds = byCase.get(id) ?? new Set<string>();
    kinds.add(kind);
    byCase.set(id, kinds);
    links.set(rule, byCase);
  };
  for (const e of edges) {
    if (e.kind !== "supports" && e.kind !== "contradicts" && e.kind !== "used") continue;
    const a = byId.get(e.a);
    const b = byId.get(e.b);
    if (!a || !b) continue;
    const c = a.type === "case" ? a : b.type === "case" ? b : null;
    const t = c === a ? b : a;
    if (!c) continue;
    if (t.type === "rule" || t.type === "playbook") cite(t.id, c.id, e.kind);
    else if (t.type === "hub") for (const r of rulesOf.get(t.id) ?? []) cite(r, c.id, e.kind);
  }

  const hubs: Hub[] = nodes
    .filter((n) => n.type === "rule" || n.type === "playbook")
    .map((node) => {
      const dots: Dot[] = [];
      for (const [caseId, kinds] of links.get(node.id) ?? []) {
        const c = byId.get(caseId);
        if (!c) continue;
        dots.push({ node: c, at: at(c), side: sideOf(kinds, outcomeOf.get(caseId)), outcome: outcomeOf.get(caseId) });
      }
      dots.sort((a, b) => a.at - b.at || a.node.id.localeCompare(b.node.id));
      return {
        node,
        signals: (signalsOf.get(node.id) ?? []).map((id) => byId.get(id)).filter((n): n is GNode => Boolean(n)),
        dots,
        older: Math.max(0, dots.length - HUB_CAP),
      };
    })
    .sort((a, b) => (RANK[a.node.state] ?? 5) - (RANK[b.node.state] ?? 5) || b.node.evidence - a.node.evidence || a.node.id.localeCompare(b.node.id));

  const looseAll = nodes.filter((n) => n.type === "case" && !cited.has(n.id)).sort((a, b) => at(a) - at(b));
  const loose = looseAll
    .slice(-LOOSE_CAP)
    .map((c) => ({ node: c, at: at(c), side: "for" as Side, outcome: outcomeOf.get(c.id) }))
    .sort((a, b) => a.at - b.at || a.node.id.localeCompare(b.node.id));

  return { hubs, loose: { dots: loose, older: Math.max(0, looseAll.length - LOOSE_CAP) } };
}

/* ---------- layout ---------- */

/** A ring is one day of settling: every case that settled that day sits on the same circle. */
interface Ring {
  day: number;
  label: string;
  r: number;
  dots: { dot: Dot; angle: number }[];
}

interface Cluster {
  key: string;
  node?: GNode;
  title: string;
  sub: string;
  signals: GNode[];
  rings: Ring[];
  radius: number;
  x: number;
  y: number;
  scale: number;
}

const DOT_R = 3.4;
const RING_GAP = 13; // space between two dots on a ring
const RING_STEP = 27; // space between one day and the next
const R0 = 58; // first ring, clear of the hub square and its label
const START = -90; // degrees: rings begin at twelve o'clock, each one leaving its gap at the top

function ringsOf(dots: Dot[]): Ring[] {
  const days = new Map<number, Dot[]>();
  for (const d of dots) {
    const key = Math.floor(d.at / DAY_MS);
    const list = days.get(key);
    if (list) list.push(d);
    else days.set(key, [d]);
  }
  const rings: Ring[] = [];
  let prev = R0 - RING_STEP;
  for (const [day, list] of [...days.entries()].sort((a, b) => a[0] - b[0])) {
    const n = list.length;
    const r = Math.max(prev + RING_STEP, n > 1 ? (n * RING_GAP) / (2 * Math.PI) : 0, R0);
    rings.push({
      day,
      label: shortStamp(day * DAY_MS + 12 * 3_600_000),
      r,
      dots: list.map((dot, i) => ({ dot, angle: START + 180 / n + (360 * i) / n })),
    });
    prev = r;
  }
  return rings;
}

/**
 * Place the clusters: one disc per rule, its cases on dated rings around the hub, newest outermost.
 * The discs are packed into a grid and each one is scaled to the room it got, so the picture is the
 * same on any screen and nothing is ever placed by chance.
 */
function layout(clusters: Omit<Cluster, "x" | "y" | "scale">[], w: number, h: number, inset = 0): Cluster[] {
  const n = Math.max(1, clusters.length);
  w = Math.max(240, w - inset);
  const cols = n <= 2 ? n : n <= 4 ? 2 : Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const cw = w / cols;
  const ch = h / rows;
  return clusters.map((c, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const lead = ((cols - inRow) * cw) / 2;
    const room = Math.min(cw, ch) / 2 - 38;
    const scale = Math.max(0.45, Math.min(1.22, room / Math.max(c.radius, 1)));
    return { ...c, x: inset + lead + cw * ((i % cols) + 0.5), y: ch * (row + 0.5), scale };
  });
}

/* ---------- swatches ---------- */

const caseFill = (dot: Dot) => (dot.node.state === "checking" ? "var(--b)" : "var(--sub)");
const caseRing = (dot: Dot) => (dot.outcome?.state === "win" ? "var(--g)" : dot.outcome?.state === "loss" ? "var(--r)" : null);
const stateColor = (state: GState) => (state === "review" ? "var(--p)" : state === "checking" ? "var(--b)" : state === "paused" ? "var(--sub)" : "var(--ink)");

/* ---------- the graph ---------- */

const SAMPLE_GRAPH = { nodes: GRAPH_NODES, edges: GRAPH_EDGES };

type Filter = { rule: boolean; playbook: boolean; case: boolean };

const FIELDS: [keyof Filter, string][] = [
  ["rule", "Rules"],
  ["playbook", "Playbooks"],
  ["case", "Cases"],
];

/** Presets for a live graph: the API is asked for a new cutoff, so the choice is a real request. */
const watAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000 + 3_600_000).toISOString().slice(0, 13) + ":00";
const LIVE_PRESETS = [
  { id: "", label: "Now" },
  { id: watAgo(24), label: "24 hours ago" },
  { id: watAgo(24 * 7), label: "7 days ago" },
  { id: watAgo(24 * 30), label: "30 days ago" },
];

/**
 * The memory graph. Every rule and playbook is a hub with the cases it read around it, one ring per
 * day those cases settled and the newest ring on the outside. The thin lines are the reads: solid
 * when the case agreed with the rule, dashed when it counted against it, ringed green or red for how
 * the case turned out. Time runs outward, so a cutoff simply stops drawing rings — nothing is ever
 * shown that the as-of had not learned yet.
 */
export function MemoryGraph({
  onOpen,
  graph = SAMPLE_GRAPH,
  timeline = true,
  note,
  asOf,
}: {
  onOpen: (kind: "rule" | "case", id: string) => void;
  graph?: { nodes: GNode[]; edges: GEdge[] };
  /** False for a live graph: the as-of control then asks the API for another cutoff. */
  timeline?: boolean;
  /** A line under the graph, for what the API had to leave out. */
  note?: string;
  /** The cutoff the API answered at, as an ISO instant. */
  asOf?: string;
}) {
  const { asOf: consoleAsOf, setAsOf } = useConsole();
  const { dev } = useViewMode();
  const picture = useMemo(() => buildPicture(graph.nodes, graph.edges), [graph]);
  const [field, setField] = useState<Filter>({ rule: true, playbook: true, case: true });
  const [q, setQ] = useState("");
  const [legend, setLegend] = useState(true);
  const [hover, setHover] = useState<{ lines: string[]; mono: string; x: number; y: number } | null>(null);
  const [box, setBox] = useState({ w: 960, h: 620 });
  const wrap = useRef<HTMLDivElement>(null);

  // The rings are drawn in pixels, so the canvas needs the room it actually got.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setBox({ w: Math.max(320, e.contentRect.width), h: Math.max(280, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [day, setDay] = useState(() => (timeline ? asOfToDay(consoleAsOf) : SPAN_DAYS));

  // The console's As-of is set from outside this graph too (the top bar, the scrubber).
  useEffect(() => {
    if (timeline) setDay(asOfToDay(consoleAsOf));
  }, [consoleAsOf, timeline]);

  const cutoff = timeline ? DAY_BASE + day * DAY_MS : Date.parse(asOf ?? "") || DAY_BASE + SPAN_DAYS * DAY_MS;

  const match = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^\$/, "");
    if (!s) return null;
    return new Set(graph.nodes.filter((n) => n.id.toLowerCase().includes(s) || n.label.toLowerCase().includes(s) || n.plain.toLowerCase().includes(s)).map((n) => n.id));
  }, [q, graph.nodes]);

  const shown = picture.hubs.filter((h) => field[h.node.type === "playbook" ? "playbook" : "rule"]);
  const clusters: Omit<Cluster, "x" | "y" | "scale">[] = shown.map((h) => {
    const rings = ringsOf(h.dots.filter((d) => d.at <= cutoff + 1000).slice(-HUB_CAP));
    return {
      key: h.node.id,
      node: h.node,
      title: shortRule(dev ? h.node.dev : h.node.plain),
      sub: `${h.node.evidence.toLocaleString("en-US")} ${h.node.evidence === 1 ? "case" : "cases"}`,
      signals: h.signals,
      rings,
      radius: (rings.length ? rings[rings.length - 1]!.r : R0) + 18,
    };
  });
  const looseOpen = field.case ? picture.loose.dots.filter((d) => d.at <= cutoff + 1000) : [];
  if (looseOpen.length) {
    const rings = ringsOf(looseOpen);
    clusters.push({
      key: "__loose",
      title: "No rule reads these yet",
      sub: `${looseOpen.length}${picture.loose.older ? ` of ${looseOpen.length + picture.loose.older}` : ""} newest cases`,
      signals: [],
      rings,
      radius: (rings.length ? rings[rings.length - 1]!.r : R0) + 18,
    });
  }
  // the legend is a panel on the canvas, so the discs are laid out in the room beside it
  const placed = layout(clusters, box.w, box.h, legend ? 244 : 0);

  const counts = useMemo(() => {
    let cases = 0;
    let signals = 0;
    for (const h of picture.hubs) {
      cases += h.dots.length;
      signals += h.signals.length;
    }
    return {
      rules: picture.hubs.filter((h) => h.node.type === "rule").length,
      playbooks: picture.hubs.filter((h) => h.node.type === "playbook").length,
      cases,
      signals,
      waiting: picture.hubs.filter((h) => h.node.state === "review").length,
    };
  }, [picture]);

  const stats = useMemo<[string, number][]>(() => {
    const rows: [string, number][] = [["Rules", counts.rules]];
    if (counts.playbooks) rows.push(["Playbooks", counts.playbooks]);
    rows.push(["Cases", counts.cases], ["Signals", counts.signals], ["Waiting on you", counts.waiting]);
    return rows;
  }, [counts]);

  const status = useMemo(() => {
    const proposed = picture.hubs.filter((h) => h.node.state === "review");
    if (!proposed.length || picture.hubs.some((h) => h.node.state === "active")) return null;
    const evidence = proposed.reduce((a, h) => a + h.node.evidence, 0);
    return `${proposed.length === 1 ? "One proposal waits" : `${proposed.length} proposals wait`} on ${evidence.toLocaleString("en-US")} cases of evidence. Approve to arm.`;
  }, [picture]);

  const open = (node: GNode) => onOpen(node.type === "rule" || node.type === "playbook" ? "rule" : "case", node.refId ?? node.id);
  const tip = (lines: string[], mono: string, x: number, y: number) =>
    setHover({ lines, mono, x: Math.min(x + 14, (typeof window === "undefined" ? 1200 : window.innerWidth) - 290), y: Math.min(y + 16, (typeof window === "undefined" ? 800 : window.innerHeight) - 92) });
  const dotTip = (dot: Dot, x: number, y: number) =>
    tip(
      [dot.node.plain],
      `${dot.node.id} · ${dot.side === "against" ? "counts against" : "read by the rule"} · settled ${shortStamp(dot.at)}${dot.outcome ? ` · ${STATE_WORD[dot.outcome.state].toLowerCase()}` : ""}`,
      x,
      y,
    );
  const now = cutoff >= DAY_BASE + SPAN_DAYS * DAY_MS - 60_000;
  const asOfLabel = now && timeline ? "now" : shortStamp(cutoff);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface">
      {/* one slim toolbar; the canvas starts right under it */}
      <div className="flex flex-none flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-ln px-3 py-2">
        <span className="mr-1 text-[13px] font-medium text-ink">Memory graph</span>
        <label className="flex h-7 min-w-[170px] flex-1 items-center gap-1.5 rounded-md border border-ln px-2 text-sub focus-within:border-sub">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5L14 14" />
          </svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a rule, signal or case" aria-label="Search the memory graph" className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-sub" />
          {q ? (
            <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-sub hover:text-ink">
              <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-12">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          ) : null}
        </label>

        <div className="flex items-center gap-0.5" role="group" aria-label="Show">
          {FIELDS.filter(([f]) => f !== "playbook" || counts.playbooks > 0).map(([f, label]) => (
            <button
              key={f}
              type="button"
              aria-pressed={field[f]}
              onClick={() => setField((s) => ({ ...s, [f]: !s[f] }))}
              className="inline-flex h-7 items-center rounded-md border border-transparent px-2 text-xs font-medium text-sub transition-colors hover:text-ink aria-pressed:border-ln aria-pressed:bg-soft aria-pressed:text-ink"
            >
              {label}
            </button>
          ))}
        </div>

        {timeline ? <span className="font-mono text-[11px] whitespace-nowrap text-sub">as of {asOfLabel}</span> : <Dropdown label={<span className="text-sub">As of</span>} value={consoleAsOf} options={LIVE_PRESETS} onChange={setAsOf} menuLabel="As of date" />}
      </div>

      <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden">
        <svg width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} className="block" role="group" aria-label="Memory graph">
          <defs>
            <pattern id="memory-dots" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="var(--ln)" />
            </pattern>
          </defs>
          <rect width={box.w} height={box.h} fill="url(#memory-dots)" />

          {placed.map((c) => {
            const lit = !match || (c.node ? match.has(c.node.id) || c.signals.some((s) => match.has(s.id)) : false) || c.rings.some((r) => r.dots.some((d) => match.has(d.dot.node.id)));
            const s = c.scale;
            const dr = Math.max(2.6, DOT_R * s);
            const hub = 17;
            return (
              <g key={c.key} opacity={lit ? 1 : 0.22} className="transition-opacity duration-200">
                {/* the reads themselves, before the nodes so the dots stay clean */}
                {c.rings.map((ring) =>
                  ring.dots.map(({ dot, angle }) => {
                    const a = (angle * Math.PI) / 180;
                    const x = c.x + Math.cos(a) * ring.r * s;
                    const y = c.y + Math.sin(a) * ring.r * s;
                    const dim = match && !match.has(dot.node.id);
                    return (
                      <line
                        key={`e-${dot.node.id}`}
                        x1={c.x}
                        y1={c.y}
                        x2={x}
                        y2={y}
                        stroke="var(--ln)"
                        strokeWidth="1"
                        strokeDasharray={dot.side === "against" ? "2 3" : undefined}
                        opacity={dim ? 0.25 : 0.7}
                      />
                    );
                  }),
                )}

                {/* one faint circle per day, so the rings read as days and not as scattered dots */}
                {c.rings.map((ring) => (
                  <circle key={`r-${ring.day}`} cx={c.x} cy={c.y} r={ring.r * s} fill="none" stroke="var(--ln)" strokeWidth="1" strokeDasharray="1 8" opacity="0.65" />
                ))}

                {/* the newest ring says its day; every other day is a hover away */}
                {c.rings.length ? (
                  <text x={c.x} y={c.y - c.rings[c.rings.length - 1]!.r * s - 5} textAnchor="middle" className="fill-[color:var(--sub)] font-mono" style={{ fontSize: 8.5 }}>
                    {c.rings[c.rings.length - 1]!.label}
                  </text>
                ) : null}

                {/* the hub: a square for the rule, circles for the signals it reads */}
                {c.signals.map((sig, i) => {
                  const angle = c.signals.length === 1 ? -118 : -150 + (i * 120) / Math.max(1, c.signals.length - 1);
                  const a = (angle * Math.PI) / 180;
                  const r = Math.max(24, Math.min(32, R0 * s - 12));
                  const x = c.x + Math.cos(a) * r;
                  const y = c.y + Math.sin(a) * r;
                  return (
                    <g key={sig.id}>
                      <line x1={c.x} y1={c.y} x2={x} y2={y} stroke="var(--ln)" strokeWidth="1" strokeDasharray="1 3" />
                      <circle
                        cx={x}
                        cy={y}
                        r={Math.max(2.4, 3 * s)}
                        fill="none"
                        stroke="var(--sub)"
                        strokeWidth="1.2"
                        role="button"
                        tabIndex={0}
                        aria-label={`Open ${sig.label}`}
                        className="cursor-pointer outline-none focus-visible:stroke-check"
                        onMouseEnter={(e) => tip([sig.plain], sig.label, e.clientX, e.clientY)}
                        onMouseMove={(e) => tip([sig.plain], sig.label, e.clientX, e.clientY)}
                        onMouseLeave={() => setHover(null)}
                        onFocus={(e) => {
                          const b = e.currentTarget.getBoundingClientRect();
                          tip([sig.plain], sig.label, b.right, b.top);
                        }}
                        onBlur={() => setHover(null)}
                      />
                    </g>
                  );
                })}

                <rect
                  x={c.x - hub}
                  y={c.y - hub}
                  width={hub * 2}
                  height={hub * 2}
                  rx={8}
                  fill="var(--soft)"
                  stroke={c.node ? stateColor(c.node.state) : "var(--sub)"}
                  strokeWidth={c.node?.state === "paused" ? 1 : 1.4}
                  strokeDasharray={!c.node || c.node.state === "paused" ? "3 3" : undefined}
                />
                <circle cx={c.x} cy={c.y} r={4} fill={c.node ? stateColor(c.node.state) : "transparent"} stroke={c.node ? "none" : "var(--sub)"} strokeWidth="1" />

                {/* the label: a rule is named by what it does, not by its handle */}
                <text x={c.x} y={c.y + c.radius * s + 14} textAnchor="middle" className="fill-[color:var(--ink)]" style={{ fontSize: 11, fontWeight: 500 }}>
                  {c.title}
                </text>
                <text x={c.x} y={c.y + c.radius * s + 25} textAnchor="middle" className="fill-[color:var(--sub)] font-mono" style={{ fontSize: 8.5 }}>
                  {c.sub}
                </text>

                {c.node ? (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={hub * 1.6}
                    fill="transparent"
                    role="button"
                    tabIndex={0}
                    aria-label={`Open ${c.node.label}, ${STATE_WORD[c.node.state]}`}
                    className="cursor-pointer outline-none focus-visible:stroke-check"
                    onClick={() => open(c.node!)}
                    onMouseEnter={(e) => tip([c.node!.plain], `${c.node!.label} · ${c.node!.evidence} cases`, e.clientX, e.clientY)}
                    onMouseMove={(e) => tip([c.node!.plain], `${c.node!.label} · ${c.node!.evidence} cases`, e.clientX, e.clientY)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={(e) => {
                      const b = e.currentTarget.getBoundingClientRect();
                      tip([c.node!.plain], c.node!.label, b.right, b.top);
                    }}
                    onBlur={() => setHover(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        open(c.node!);
                      }
                    }}
                  />
                ) : null}

                {c.rings.map((ring) =>
                  ring.dots.map(({ dot, angle }) => {
                    const a = (angle * Math.PI) / 180;
                    const x = c.x + Math.cos(a) * ring.r * s;
                    const y = c.y + Math.sin(a) * ring.r * s;
                    const dim = match && !match.has(dot.node.id);
                    const ring2 = caseRing(dot);
                    return (
                      <g key={`d-${dot.node.id}`}>
                        <circle cx={x} cy={y} r={dr} fill={caseFill(dot)} stroke={ring2 ?? "transparent"} strokeWidth="1.5" opacity={dim ? 0.25 : 1} />
                        <circle
                          cx={x}
                          cy={y}
                          r={dr + 5}
                          fill="transparent"
                          role="button"
                          tabIndex={0}
                          aria-label={`Open ${dot.node.label}, ${STATE_WORD[dot.node.state]}`}
                          className="cursor-pointer outline-none focus-visible:stroke-check"
                          onClick={() => open(dot.node)}
                          onMouseEnter={(e) => dotTip(dot, e.clientX, e.clientY)}
                          onMouseMove={(e) => dotTip(dot, e.clientX, e.clientY)}
                          onMouseLeave={() => setHover(null)}
                          onFocus={(e) => {
                            const b = e.currentTarget.getBoundingClientRect();
                            dotTip(dot, b.right, b.top);
                          }}
                          onBlur={() => setHover(null)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              open(dot.node);
                            }
                          }}
                        />
                      </g>
                    );
                  }),
                )}
              </g>
            );
          })}
        </svg>

        {/* the keys, floating over the canvas the way a graph tool does it */}
        <div className="pointer-events-none absolute inset-x-0 top-2 flex flex-col items-end gap-1 px-3">
          <p className="rounded-md bg-surface/85 px-2 py-1 font-mono text-[10px] text-sub backdrop-blur-sm">as of {now && timeline ? "now" : longStamp(cutoff)}</p>
          {dev ? (
            <p className="pointer-events-auto max-w-[420px] rounded-md bg-surface/85 px-2 py-1 font-mono text-[10px] break-all text-sub backdrop-blur-sm select-all">
              GET /v1/memory/graph?as_of={asOf ?? "now"}&amp;limit={GRAPH_CASE_LIMIT}
            </p>
          ) : null}
        </div>

        <div className="absolute bottom-3 left-3 w-[236px] overflow-hidden rounded-[10px] border border-ln bg-surface/95 text-[11px] leading-4 backdrop-blur-sm">
          <button type="button" aria-expanded={legend} aria-controls="memory-legend" onClick={() => setLegend((v) => !v)} className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-ink">
            Legend
            <svg viewBox="0 0 16 16" aria-hidden="true" className={`ico ico-12 text-sub transition-transform ${legend ? "rotate-180" : ""}`}>
              <path d="M4 6.5L8 10.5l4-4" />
            </svg>
          </button>
          {legend ? (
            <div id="memory-legend" className="px-3 pb-2.5">
              <p className="pt-1 text-[10px] font-medium tracking-wide text-sub uppercase">Statistics</p>
              <dl className="mt-1 space-y-0.5">
                {stats.map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-2">
                    <dt className="text-sub">{label}</dt>
                    <dd className="font-mono text-[10.5px] text-ink">{value.toLocaleString("en-US")}</dd>
                  </div>
                ))}
              </dl>

              <p className="mt-2.5 border-t border-ln pt-2 text-[10px] font-medium tracking-wide text-sub uppercase">Connections</p>
              <ul className="mt-1 space-y-1">
                {[
                  { art: <span className="block h-[1px] w-3.5 bg-sub" />, name: "Reads", says: "The rule read this case" },
                  { art: <span className="block h-[1px] w-3.5 border-t border-dashed border-sub" />, name: "Counted against", says: "The case pushed the other way" },
                  { art: <i className="block size-[7px] rounded-full" style={{ background: "var(--sub)", boxShadow: "0 0 0 1.5px var(--g)" }} />, name: "Won", says: "How the case turned out" },
                  { art: <i className="block size-[7px] rounded-full" style={{ background: "var(--sub)", boxShadow: "0 0 0 1.5px var(--r)" }} />, name: "Lost", says: "How the case turned out" },
                  { art: <i className="block size-[7px] rounded-full bg-check" />, name: "Checking back", says: "Not settled yet" },
                ].map((row) => (
                  <li key={row.name} className="flex items-start gap-2">
                    <span className="mt-[6px] flex w-3.5 flex-none items-center justify-center">{row.art}</span>
                    <span className="min-w-0">
                      <span className="block text-ink">{row.name}</span>
                      <span className="block text-[10px] leading-3.5 text-sub">{row.says}</span>
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-2.5 border-t border-ln pt-2 text-[10px] leading-3.5 text-sub">Each ring is one day of settling; the newest is on the outside.</p>
              {status ? <p className="mt-1.5 text-ink">{status}</p> : null}
              {note ? <p className="mt-1 text-[10px] leading-3.5 text-sub">{note}</p> : null}
            </div>
          ) : null}
        </div>

        {!placed.length ? (
          <div className="absolute inset-0 grid place-items-center px-6">
            <div className="max-w-[320px] text-center">
              <svg viewBox="0 0 40 40" aria-hidden="true" className="mx-auto mb-3 size-8 stroke-sub" fill="none" strokeWidth="1.4">
                <circle cx="9" cy="12" r="3" />
                <circle cx="31" cy="9" r="3" />
                <circle cx="20" cy="30" r="3" />
                <path d="M11.5 13.5L18 27M22.5 28.5L29.5 11.5" />
              </svg>
              <p className="text-[13px] font-medium text-ink">{picture.hubs.length ? "Nothing to show at this cutoff" : "Nothing to plot yet"}</p>
              <p className="mt-1 text-xs leading-5 text-sub">{picture.hubs.length ? "The rules and cases you are filtering out were the only ones known by then." : "A rule appears here once the cases behind it settle. Record a case and run a check-back to start the graph."}</p>
              <Link href="/console/check-backs" className="btn mt-3 inline-flex">
                Go to Check-backs
              </Link>
            </div>
          </div>
        ) : null}

        {hover ? (
          <div role="tooltip" className="pointer-events-none fixed z-[60] max-w-[360px] rounded-md bg-ink px-2.5 py-2 text-xs leading-[18px] font-medium text-on-ink" style={{ left: hover.x, top: hover.y }}>
            <p>{hover.lines[0]}</p>
            <p className="mt-1 font-mono text-[11px] leading-4 font-normal break-words opacity-70">{hover.mono}</p>
          </div>
        ) : null}
      </div>

      {timeline ? <Scrubber day={day} onPreview={setDay} onCommit={(d) => (setDay(d), setAsOf(dayToAsOf(d)))} /> : null}
    </div>
  );
}

/** As-of scrubber: ink past, hatched future, a handle you drag or step with the arrow keys. */
function Scrubber({ day, onPreview, onCommit }: { day: number; onPreview: (d: number) => void; onCommit: (d: number) => void }) {
  const down = { current: false } as { current: boolean };
  const live = { current: day } as { current: number };
  const pct = (day / SPAN_DAYS) * 100;
  const atNow = day >= SPAN_DAYS - 0.02;
  return (
    <div className="flex min-h-[38px] flex-none items-center gap-3 border-t border-ln px-3 py-1.5 text-[11px] text-sub">
      <span className="w-[132px] flex-none truncate font-mono leading-4">{atNow ? "now" : dayLabel(day)}</span>
      <div
        className="relative h-2 flex-1 cursor-pointer touch-none"
        onPointerDown={(e) => {
          down.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const b = e.currentTarget.getBoundingClientRect();
          live.current = Math.max(0, Math.min(SPAN_DAYS, ((e.clientX - b.left) / b.width) * SPAN_DAYS));
          onPreview(live.current);
        }}
        onPointerMove={(e) => {
          if (!down.current) return;
          const b = e.currentTarget.getBoundingClientRect();
          live.current = Math.max(0, Math.min(SPAN_DAYS, ((e.clientX - b.left) / b.width) * SPAN_DAYS));
          onPreview(live.current);
        }}
        onPointerUp={() => {
          if (!down.current) return;
          down.current = false;
          onCommit(live.current);
        }}
        onPointerCancel={() => (down.current = false)}
      >
        <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${pct}%`, background: "color-mix(in srgb, var(--ink) 40%, transparent)" }} />
        <span className="absolute inset-y-0 right-0 rounded-sm opacity-60" style={{ width: `${100 - pct}%`, background: "repeating-linear-gradient(135deg, var(--sub) 0 1px, var(--soft) 1px 6px)" }} />
        <span
          role="slider"
          tabIndex={0}
          aria-label="As of date"
          aria-valuemin={0}
          aria-valuemax={Math.round(SPAN_DAYS * 24)}
          aria-valuenow={Math.round(day * 24)}
          aria-valuetext={atNow ? "Now" : dayLabel(day)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 1 : 0.25;
            const v = e.key === "ArrowLeft" || e.key === "ArrowDown" ? day - step : e.key === "ArrowRight" || e.key === "ArrowUp" ? day + step : e.key === "Home" ? 0 : e.key === "End" ? SPAN_DAYS : null;
            if (v == null) return;
            e.preventDefault();
            onCommit(Math.max(0, Math.min(SPAN_DAYS, v)));
          }}
          className="absolute top-1/2 -mt-[7px] -ml-[7px] size-3.5 cursor-grab rounded-full border-2 border-soft bg-ink outline-none focus-visible:ring-2 focus-visible:ring-check"
          style={{ left: `${pct}%` }}
        />
      </div>
      <button type="button" className="btn flex-none" disabled={atNow} onClick={() => onCommit(SPAN_DAYS)}>
        Back to now
      </button>
    </div>
  );
}
