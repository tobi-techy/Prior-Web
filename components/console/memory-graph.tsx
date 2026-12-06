"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Term } from "@/components/ui/term";
import { asOfToDay, dayLabel, dayShort, dayToAsOf, SPAN_DAYS } from "@/lib/as-of";
import { GRAPH_EDGES, GRAPH_NODES, type GEdge, type GNode, type GNodeType } from "@/lib/data/graph";
import { useConsole } from "@/lib/state/console-context";
import { useViewMode } from "@/lib/view-mode";

/* ---------- layout: a small deterministic force simulation, run once ---------- */

interface P {
  n: GNode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  q: number;
  deg: number;
}

const radius = (n: GNode) => (n.type === "hub" ? Math.max(30, n.label.length * 3.6 + 14) : n.type === "case" ? 3 : 4 + 1.6 * Math.sqrt(n.evidence));

function layout(nodes: GNode[], edges: GEdge[]) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const byId = new Map<string, P>();
  const ps: P[] = nodes.map((n) => {
    const p: P = { n, x: 0, y: 0, vx: 0, vy: 0, r: radius(n), q: n.type === "hub" ? 520 : n.type === "case" ? 40 : 240, deg: 0 };
    byId.set(n.id, p);
    return p;
  });
  const hubs = ps.filter((p) => p.n.type === "hub");
  hubs.forEach((h, i) => {
    const a = (i / hubs.length) * Math.PI * 2 - Math.PI / 2;
    h.x = Math.cos(a) * 320;
    h.y = Math.sin(a) * 170;
  });
  const links = edges.map((e) => {
    const a = byId.get(e.a)!;
    const b = byId.get(e.b)!;
    a.deg++;
    b.deg++;
    const L = e.kind === "signal" ? 70 + b.r : e.kind === "conflict" ? 220 : e.kind === "supports" ? 30 + b.r : 44 + b.r;
    return { a, b, L, w: e.kind === "conflict" ? 0.04 : 0.4 };
  });
  for (const p of ps) {
    if (p.n.type === "rule" || p.n.type === "playbook") {
      const h = byId.get(`hub:${p.n.hub}`)!;
      p.x = h.x * 1.4 + (rnd() - 0.5) * 60;
      p.y = h.y * 1.4 + (rnd() - 0.5) * 60;
    }
  }
  for (const l of links) {
    if (l.a.n.type === "case") {
      l.a.x = l.b.x + (rnd() - 0.5) * 50;
      l.a.y = l.b.y + (rnd() - 0.5) * 50;
    }
  }
  let alpha = 1;
  for (let it = 0; it < 360; it++) {
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i]!;
        const b = ps[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy || 0.01;
        if (d2 < 250000) {
          const w = alpha / d2;
          a.vx -= dx * w * b.q;
          a.vy -= dy * w * b.q;
          b.vx += dx * w * a.q;
          b.vy += dy * w * a.q;
        }
        const m = a.r + b.r + (a.n.type === "case" || b.n.type === "case" ? 4 : 18);
        if (d2 < m * m) {
          const d = Math.sqrt(d2);
          const k = ((m - d) / d) * 0.35;
          a.x -= dx * k;
          a.y -= dy * k;
          b.x += dx * k;
          b.y += dy * k;
        }
      }
    }
    for (const l of links) {
      const dx = l.b.x - l.a.x;
      const dy = l.b.y - l.a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const w = ((d - l.L) / d) * alpha * l.w;
      const wa = l.b.deg / (l.a.deg + l.b.deg);
      l.a.vx += dx * w * wa;
      l.a.vy += dy * w * wa;
      l.b.vx -= dx * w * (1 - wa);
      l.b.vy -= dy * w * (1 - wa);
    }
    for (const p of ps) {
      p.vx -= p.x * 0.012 * alpha;
      p.vy -= p.y * 0.03 * alpha;
      p.vx *= 0.6;
      p.vy *= 0.6;
      p.x += p.vx;
      p.y += p.vy;
    }
    alpha = Math.max(0.02, alpha * 0.985);
  }
  const pos = new Map<string, { x: number; y: number; r: number }>();
  for (const p of ps) pos.set(p.n.id, { x: p.x, y: p.y, r: p.r });
  return pos;
}

/** Layout and lookups for one graph. Pure, so the sample and live graphs share it. */
function index(nodes: GNode[], edges: GEdge[]) {
  const m = new Map<string, Set<string>>();
  for (const e of edges) {
    if (!m.has(e.a)) m.set(e.a, new Set());
    if (!m.has(e.b)) m.set(e.b, new Set());
    m.get(e.a)!.add(e.b);
    m.get(e.b)!.add(e.a);
  }
  return { POS: layout(nodes, edges), NODE: new Map(nodes.map((n) => [n.id, n])), NEIGHBOURS: m };
}

const SAMPLE_GRAPH = { nodes: GRAPH_NODES, edges: GRAPH_EDGES };

/* ---------- view ---------- */

const MIN_K = 0.25;
const MAX_K = 4;
const clampK = (k: number) => Math.max(MIN_K, Math.min(MAX_K, k));
type TypeFilter = Record<GNodeType, boolean>;
const TYPE_LABEL: [GNodeType, string][] = [
  ["hub", "Signals"],
  ["rule", "Rules"],
  ["playbook", "Playbooks"],
  ["case", "Cases"],
];

const fill = (n: GNode) =>
  n.state === "review" ? "var(--p)" : n.state === "checking" ? "var(--b)" : n.state === "paused" ? "var(--bg)" : n.type === "case" ? "var(--sub)" : "var(--ink)";

/** In the sample graph, R-14's label follows the as-of date, so you can watch its limit tighten. Live labels are the API's. */
function labelFor(n: GNode, day: number, sample: boolean) {
  if (!sample || n.id !== "R-14") return n.label;
  return day < 8.58 ? "R-14 v1 >60%" : day < 10.38 ? "R-14 v2 >45%" : "R-14 v3 >30%";
}

function Swatch({ type }: { type: GNodeType }) {
  if (type === "hub") return <i className="size-2.5 rounded-full border border-d1" />;
  if (type === "playbook") return <i className="size-2 rounded-[2px] bg-ink" />;
  if (type === "case") return <i className="size-[5px] rounded-full bg-sub" />;
  return <i className="size-2 rounded-full bg-ink" />;
}

/**
 * Interactive memory graph. Signal hubs, rules, playbooks and the cases behind them.
 * Wheel or pinch to zoom around the cursor, drag to pan, hover to see a node's neighbours,
 * click to open it. The scrubber below shows memory as it was on any day.
 */
export function MemoryGraph({ onOpen, graph = SAMPLE_GRAPH, timeline = true }: { onOpen: (kind: "rule" | "case", id: string) => void; graph?: { nodes: GNode[]; edges: GEdge[] }; timeline?: boolean }) {
  const GRAPH_NODES = graph.nodes;
  const GRAPH_EDGES = graph.edges;
  const { POS, NODE, NEIGHBOURS } = useMemo(() => index(graph.nodes, graph.edges), [graph]);
  const { asOf, setAsOf } = useConsole();
  const { dev } = useViewMode();
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<{ id: string; mx: number; my: number } | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [types, setTypes] = useState<TypeFilter>({ hub: true, rule: true, playbook: true, case: true });
  const [q, setQ] = useState("");
  const [day, setDay] = useState(() => (timeline ? asOfToDay(asOf) : SPAN_DAYS));
  const [panning, setPanning] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean; id: string | null } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number } | null>(null);
  const fitted = useRef(false);

  // Follow the console's As-of when it changes elsewhere (top bar presets).
  useEffect(() => {
    if (timeline) setDay(asOfToDay(asOf));
  }, [asOf, timeline]);

  const match = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^\$/, "");
    if (!s) return null;
    return new Set(GRAPH_NODES.filter((n) => n.id.toLowerCase().includes(s) || n.label.toLowerCase().includes(s) || n.plain.toLowerCase().includes(s)).map((n) => n.id));
  }, [q, GRAPH_NODES]);

  const visible = useCallback((n: GNode) => types[n.type] && (n.type !== "hub" ? n.day <= day : true), [types, day]);

  const fit = useCallback(
    (only?: Set<string> | null) => {
      if (!size.w || !size.h) return;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const n of GRAPH_NODES) {
        if (only ? !only.has(n.id) : !visible(n)) continue;
        const p = POS.get(n.id)!;
        x0 = Math.min(x0, p.x - p.r);
        y0 = Math.min(y0, p.y - p.r);
        x1 = Math.max(x1, p.x + p.r + (n.type === "case" ? 0 : 56));
        y1 = Math.max(y1, p.y + p.r);
      }
      if (!Number.isFinite(x0)) return;
      const padX = 48;
      const padTop = 92;
      const padBottom = 60;
      const k = clampK(Math.min((size.w - padX * 2) / Math.max(1, x1 - x0), (size.h - padTop - padBottom) / Math.max(1, y1 - y0), only ? 1.6 : 1.4));
      setView({ k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: padTop + (size.h - padTop - padBottom) / 2 - ((y0 + y1) / 2) * k });
    },
    [size, visible, GRAPH_NODES, POS],
  );

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (!e) return;
      setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!fitted.current && size.w && size.h) {
      fitted.current = true;
      fit();
    }
  }, [size, fit]);

  const zoomAt = useCallback((mx: number, my: number, f: number) => {
    setView((v) => {
      const k = clampK(v.k * f);
      const r = k / v.k;
      return { k, x: mx - (mx - v.x) * r, y: my - (my - v.y) * r };
    });
  }, []);

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const b = el.getBoundingClientRect();
      zoomAt(e.clientX - b.left, e.clientY - b.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const local = (e: { clientX: number; clientY: number }) => {
    const b = wrap.current!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };

  const activate = (id: string) => {
    const n = NODE.get(id);
    if (!n || !visible(n)) return;
    if (n.type === "hub") setPinned((p) => (p === id ? null : id));
    else onOpen(n.type === "case" ? "case" : "rule", n.id);
  };

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    const m = local(e);
    pointers.current.set(e.pointerId, m);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k };
      drag.current = null;
      return;
    }
    const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? null;
    drag.current = { x: m.x, y: m.y, vx: view.x, vy: view.y, moved: false, id };
  };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const m = local(e);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, m);
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = clampK((pinch.current.k * d) / pinch.current.d);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, target / view.k);
      return;
    }
    const d = drag.current;
    if (d) {
      const dx = m.x - d.x;
      const dy = m.y - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) > 4) {
        d.moved = true;
        setPanning(true);
        setHover(null);
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      }
      if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
      return;
    }
    if (e.pointerType !== "mouse") return;
    const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? null;
    const n = id ? NODE.get(id) : null;
    setHover(n && visible(n) ? { id: n.id, mx: m.x, my: m.y } : null);
  };
  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const d = drag.current;
    drag.current = null;
    setPanning(false);
    if (d && !d.moved) {
      if (d.id) activate(d.id);
      else setPinned(null);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomAt(size.w / 2, size.h / 2, 1.25);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomAt(size.w / 2, size.h / 2, 0.8);
    } else if (e.key === "0") {
      e.preventDefault();
      fit();
    } else if (e.key === "Escape") {
      setPinned(null);
      setQ("");
    }
  };

  // Search: centre on the first match.
  useEffect(() => {
    if (match && match.size) fit(match);
  }, [match, fit]);

  const focus = hover?.id ?? pinned;
  const near = focus ? NEIGHBOURS.get(focus) : null;
  const lit = (id: string) => (match ? match.has(id) : !focus || id === focus || !!near?.has(id));
  const S = (id: string) => {
    const p = POS.get(id)!;
    return { x: p.x * view.k + view.x, y: p.y * view.k + view.y, r: p.r };
  };
  const nodeOp = (n: GNode) => (n.type !== "hub" && n.day > day ? 0.05 : !types[n.type] ? 0 : lit(n.id) ? 1 : 0.14);

  const hovered = hover ? NODE.get(hover.id) : null;
  const shownRules = GRAPH_NODES.filter((n) => (n.type === "rule" || n.type === "playbook") && n.day <= day).length;
  const shownCases = GRAPH_NODES.filter((n) => n.type === "case" && n.day <= day).length;
  const minor = 8 * view.k;
  const major = 64 * view.k;
  const order: GNodeType[] = ["case", "hub", "playbook", "rule"];
  const showCaseLabels = view.k >= 1.8;

  return (
    <div className="overflow-hidden rounded-[10px] border border-ln">
      <div
        ref={wrap}
        tabIndex={0}
        onKeyDown={onKey}
        aria-label="Memory graph. Plus and minus zoom, 0 fits everything, drag to pan."
        className="relative h-[calc(100vh-400px)] min-h-[480px] bg-bg outline-none focus-visible:ring-2 focus-visible:ring-check focus-visible:ring-inset"
      >
        {size.w ? (
          <svg
            width={size.w}
            height={size.h}
            className={`absolute inset-0 block touch-none select-none ${panning ? "cursor-grabbing" : hovered ? "cursor-pointer" : "cursor-grab"}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => !drag.current && setHover(null)}
            role="img"
            aria-label={`Memory graph as of ${dayLabel(day)}: ${shownRules} rules and playbooks, ${shownCases} cases.`}
          >
            <defs>
              <pattern id="g-minor" patternUnits="userSpaceOnUse" width={minor} height={minor} x={view.x % minor} y={view.y % minor}>
                <path d={`M ${minor} 0 L 0 0 0 ${minor}`} fill="none" stroke="var(--ln)" strokeWidth={1} opacity={0.55} />
              </pattern>
              <pattern id="g-major" patternUnits="userSpaceOnUse" width={major} height={major} x={view.x % major} y={view.y % major}>
                <path d={`M ${major} 0 L 0 0 0 ${major}`} fill="none" stroke="var(--ln)" strokeWidth={1} />
              </pattern>
            </defs>
            {minor >= 6 ? <rect width="100%" height="100%" fill="url(#g-minor)" /> : null}
            <rect width="100%" height="100%" fill="url(#g-major)" />

            {GRAPH_EDGES.map((e) => {
              const na = NODE.get(e.a)!;
              const nb = NODE.get(e.b)!;
              const o = Math.min(nodeOp(na), nodeOp(nb));
              if (o <= 0) return null;
              const hot = focus && (e.a === focus || e.b === focus);
              const a = S(e.a);
              const b = S(e.b);
              return (
                <line
                  key={`${e.a}-${e.b}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={e.kind === "signal" ? "var(--strong)" : e.kind === "conflict" ? "var(--ink)" : "var(--sub)"}
                  strokeWidth={hot ? 1.5 : 1}
                  strokeDasharray={e.kind === "contradicts" ? "3 3" : e.kind === "conflict" ? "6 4" : undefined}
                  opacity={o * (e.kind === "signal" ? 1 : e.kind === "conflict" ? 0.7 : hot ? 0.9 : 0.5)}
                />
              );
            })}

            {order.flatMap((t) =>
              GRAPH_NODES.filter((n) => n.type === t).map((n) => {
                const o = nodeOp(n);
                if (o <= 0) return null;
                const p = S(n.id);
                const live = n.type === "hub" || n.day <= day;
                const isFocus = focus === n.id || (match?.has(n.id) ?? false);
                if (n.type === "hub") {
                  const fs = Math.max(10, Math.min(12, 11 * view.k));
                  const showText = view.k >= 0.3;
                  const r = Math.max(p.r * view.k, showText ? (n.label.length * fs * 0.62) / 2 + 8 : 0);
                  return (
                    <g key={n.id} data-id={live ? n.id : undefined} opacity={o} className="transition-opacity duration-150">
                      <circle cx={p.x} cy={p.y} r={r} fill="var(--bg)" stroke={`var(--d${n.slot})`} strokeWidth={isFocus ? 2 : 1.25} />
                      {showText ? (
                        <text x={p.x} y={p.y} dy="0.35em" textAnchor="middle" fill="var(--tx)" style={{ font: `500 ${fs}px var(--font-mono)` }}>
                          {n.label}
                        </text>
                      ) : null}
                    </g>
                  );
                }
                const r = n.type === "case" ? Math.max(2, 3 * Math.sqrt(view.k)) : Math.max(3, p.r * Math.sqrt(view.k));
                const f = fill(n);
                const stroke = n.state === "paused" ? "var(--sub)" : "none";
                const showLabel = n.type !== "case" ? view.k >= 0.4 : showCaseLabels || focus === n.id || (focus != null && near?.has(n.id) && view.k >= 1.2);
                return (
                  <g key={n.id} data-id={live ? n.id : undefined} opacity={o} className="transition-opacity duration-150">
                    {isFocus ? (
                      n.type === "playbook" ? (
                        <rect x={p.x - r - 4} y={p.y - r - 4} width={(r + 4) * 2} height={(r + 4) * 2} rx={5} fill="none" stroke="var(--ink)" />
                      ) : (
                        <circle cx={p.x} cy={p.y} r={r + 4} fill="none" stroke="var(--ink)" />
                      )
                    ) : null}
                    {/* generous hit area for small dots */}
                    <circle cx={p.x} cy={p.y} r={Math.max(r, 9)} fill="transparent" />
                    {n.type === "playbook" ? (
                      <rect x={p.x - r} y={p.y - r} width={r * 2} height={r * 2} rx={Math.min(4, r / 2)} fill={f} stroke={stroke} strokeDasharray={n.state === "paused" ? "3 2" : undefined} />
                    ) : (
                      <circle cx={p.x} cy={p.y} r={r} fill={f} stroke={stroke} strokeWidth={1.25} strokeDasharray={n.state === "paused" ? "3 2" : undefined} />
                    )}
                    {showLabel ? (
                      <text x={p.x + r + 6} y={p.y} dy="0.35em" fill={n.type === "case" ? "var(--sub)" : "var(--ink)"} stroke="var(--bg)" strokeWidth={3} paintOrder="stroke" strokeLinejoin="round" style={{ font: `500 ${n.type === "case" ? 11 : 12}px var(--font-mono)` }}>
                        {labelFor(n, day, graph === SAMPLE_GRAPH)}
                      </text>
                    ) : null}
                  </g>
                );
              }),
            )}
          </svg>
        ) : null}

        {/* filters + legend, top left */}
        <div className="absolute top-3 left-3 z-[4] flex max-w-[calc(100%-24px)] flex-col gap-2 rounded-[10px] border border-ln bg-surface p-2">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Show node types">
            {TYPE_LABEL.map(([t, l]) => (
              <button
                key={t}
                type="button"
                aria-pressed={types[t]}
                onClick={() => setTypes((s) => ({ ...s, [t]: !s[t] }))}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-transparent px-2 text-xs font-medium text-sub transition-colors hover:text-ink aria-pressed:border-ln aria-pressed:bg-soft aria-pressed:text-ink"
              >
                <Swatch type={t} />
                {l}
              </button>
            ))}
            <label className="ml-1 flex h-7 items-center gap-1.5 rounded-md border border-ln px-2 text-sub focus-within:border-sub">
              <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" />
              </svg>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Find R-14, $WIF, case_…"
                aria-label="Search by id or name"
                className="w-[150px] bg-transparent text-xs text-ink outline-none placeholder:text-sub"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-sub" aria-label="Legend">
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-review" />
              Needs review
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-check" />
              Checking back
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-ink" />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full border border-dashed border-sub" />
              Paused
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-3.5 border-t border-sub" />
              supports
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-3.5 border-t border-dashed border-sub" />
              counts against
            </span>
            <span className="inline-flex items-center gap-1.5">Size = evidence</span>
          </div>
          {match ? (
            <p className="px-1 text-xs text-sub" role="status">
              {match.size ? `${match.size} match${match.size === 1 ? "" : "es"}. Esc clears.` : "No matches."}
            </p>
          ) : null}
        </div>

        {/* tooltip */}
        {hovered ? (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-[6] w-max max-w-[300px] rounded-md bg-ink px-2.5 py-2 text-xs leading-[18px] font-medium text-on-ink"
            style={{
              left: Math.min(hover!.mx + 14, size.w - 312),
              top: hover!.my + 14 + 90 > size.h ? hover!.my - 14 - 70 : hover!.my + 14,
            }}
          >
            <p>{hovered.plain}</p>
            <p className="mt-1 font-mono font-normal opacity-70">{dev ? hovered.dev : hovered.type === "hub" ? hovered.label : hovered.id}</p>
          </div>
        ) : null}

        {/* zoom, bottom left */}
        <div className="absolute bottom-3 left-3 z-[4] flex h-8 items-center rounded-md border border-ln bg-surface" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom out" title="Zoom out · −" onClick={() => zoomAt(size.w / 2, size.h / 2, 0.8)} disabled={view.k <= MIN_K} className="grid h-full w-8 place-items-center text-sub hover:text-ink disabled:opacity-40">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
              <path d="M3.5 8h9" />
            </svg>
          </button>
          <span className="w-12 border-x border-ln text-center font-mono text-xs leading-[30px] text-ink tabular-nums" aria-live="polite" aria-label={`Zoom ${Math.round(view.k * 100)}%`}>
            {Math.round(view.k * 100)}%
          </span>
          <button type="button" aria-label="Zoom in" title="Zoom in · +" onClick={() => zoomAt(size.w / 2, size.h / 2, 1.25)} disabled={view.k >= MAX_K} className="grid h-full w-8 place-items-center text-sub hover:text-ink disabled:opacity-40">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
              <path d="M3.5 8h9M8 3.5v9" />
            </svg>
          </button>
          <button type="button" aria-label="Fit all nodes" title="Fit all · 0" onClick={() => fit()} className="grid h-full w-8 place-items-center border-l border-ln text-sub hover:text-ink">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
              <path d="M2.5 5.5v-3h3M10.5 2.5h3v3M13.5 10.5v3h-3M5.5 13.5h-3v-3" />
              <circle cx="8" cy="8" r="1.5" />
            </svg>
          </button>
        </div>
        {pinned ? (
          <p className="absolute right-3 bottom-3 z-[4] rounded-md border border-ln bg-surface px-2 py-1.5 text-xs text-sub">
            Showing what {NODE.get(pinned)?.label.toLowerCase().replace(/^\w/, (c) => c.toUpperCase())} feeds. Click empty space to clear.
          </p>
        ) : null}
      </div>
      {timeline ? <Scrubber
        day={day}
        rules={shownRules}
        cases={shownCases}
        onPreview={setDay}
        onCommit={(d) => {
          setDay(d);
          setAsOf(dayToAsOf(d));
        }}
      /> : null}
    </div>
  );
}

/** As-of scrubber: ink past, hatched future, a handle you drag or step with the arrow keys. */
function Scrubber({ day, rules, cases, onPreview, onCommit }: { day: number; rules: number; cases: number; onPreview: (d: number) => void; onCommit: (d: number) => void }) {
  const trk = useRef<HTMLDivElement>(null);
  const live = useRef(day);
  const down = useRef(false);
  const pct = (day / SPAN_DAYS) * 100;
  const atNow = day >= SPAN_DAYS - 0.02;
  const seek = (clientX: number) => {
    const b = trk.current!.getBoundingClientRect();
    const d = Math.max(0, Math.min(SPAN_DAYS, ((clientX - b.left) / b.width) * SPAN_DAYS));
    live.current = d;
    onPreview(d);
  };
  const ticks = [0, 2, 4, 6, 8, 10, 12];
  return (
    <div className="flex min-h-[60px] items-center gap-4 border-t border-ln px-4 py-2 text-xs text-sub max-[760px]:flex-wrap">
      <span className="w-[210px] flex-none leading-4 max-[760px]:w-auto">
        <span className="block text-ink">
          <Term k="as-of">As of</Term> <span className="font-mono">{atNow ? "now" : dayLabel(day)}</span>
        </span>
        <span className="font-mono">
          {rules} rules · {cases} cases
        </span>
      </span>
      <div
        ref={trk}
        className="relative h-2 flex-1 cursor-pointer touch-none"
        onPointerDown={(e) => {
          down.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          seek(e.clientX);
        }}
        onPointerMove={(e) => down.current && seek(e.clientX)}
        onPointerUp={() => {
          if (!down.current) return;
          down.current = false;
          onCommit(live.current);
        }}
        onPointerCancel={() => (down.current = false)}
      >
        <span className="absolute inset-y-0 left-0 rounded-sm bg-[color-mix(in_srgb,var(--ink)_40%,transparent)]" style={{ width: `${pct}%` }} />
        <span className="absolute inset-y-0 right-0 rounded-sm bg-[repeating-linear-gradient(135deg,var(--sub)_0_1px,var(--soft)_1px_6px)] opacity-60" style={{ width: `${100 - pct}%` }} />
        {ticks.map((t) => (
          <span key={t} className={`pointer-events-none absolute top-3.5 font-mono text-[11px] leading-none whitespace-nowrap text-sub ${t === 0 ? "" : t === 12 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: `${(t / SPAN_DAYS) * 100}%` }}>
            {dayShort(t)}
          </span>
        ))}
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
