"use client";

import { useMemo, useState } from "react";
import type { Rule } from "@/lib/types";

type Filter = "all" | "rules" | "playbooks" | "review" | "Personal" | "Network";
const HUBS = ["HOLDERS", "LIQUIDITY", "DEPLOYER", "AGE + VOLUME", "REGIME"];
const HUB_OF: Record<string, number> = { "R-14": 0, "R-21": 0, "R-11": 1, "P-05": 1, "R-09": 2, "P-04": 2, "P-02": 3, "R-22": 3, "R-17": 4, "P-07": 4 };
const EXTRA = [
  { id: "P-04", sentence: "Buy small when a known good deployer launches", fires: 19 },
  { id: "P-05", sentence: "Take half at 2x on Jupiter launches", fires: 11 },
  { id: "P-07", sentence: "Hold Predict YES under 0.35 when news is confirmed", fires: 6 },
];

/** Calm node-link view with stable positions: signal hubs, rules and playbooks, and case dots. */
export function MemoryGraph({ rules, onOpen }: { rules: Rule[]; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [hover, setHover] = useState<string | null>(null);

  const g = useMemo(() => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const W = 1100, H = 700, cx = W / 2, cy = H / 2;
    const hubs = HUBS.map((h, i) => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      return { id: h, x: cx + Math.cos(a) * 230, y: cy + 20 + Math.sin(a) * 165, r: h.length * 3.7 + 14 };
    });
    const items = [
      ...rules.map((r) => ({ id: r.id, kind: r.kind === "playbook" ? "pb" : "rule", status: r.status, scope: r.scope, fires: r.firesTotal, sentence: r.sentence })),
      ...EXTRA.map((p) => ({ id: p.id, kind: "pb", status: "active" as const, scope: "Personal" as const, fires: p.fires, sentence: p.sentence })),
    ];
    const used: Record<number, number> = {};
    const nodes = items.map((it) => {
      const hi = HUB_OF[it.id] ?? 0;
      const h = hubs[hi]!;
      const k = (used[hi] = (used[hi] ?? 0) + 1);
      const base = Math.atan2(h.y - cy, h.x - cx) + (k === 1 ? -0.55 : 0.55);
      const d = h.r + 62;
      const x = h.x + Math.cos(base) * d, y = h.y + Math.sin(base) * d;
      const cases = it.kind === "pb" && it.id !== "P-02" ? [] : Array.from({ length: Math.min(10, Math.max(2, Math.round(it.fires / 6))) }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + rnd() * 0.5, dd = 34 + rnd() * 16, o = rnd();
        return { x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd, dashed: o > 0.8 };
      });
      return { ...it, x, y, hub: h, r: 6 + 6 * Math.sqrt(it.fires / 63), cases };
    });
    return { W, H, hubs, nodes };
  }, [rules]);

  const visible = (n: (typeof g.nodes)[number]) =>
    (filter === "all" || (filter === "rules" && n.kind === "rule") || (filter === "playbooks" && n.kind === "pb") || (filter === "review" && n.status === "proposed") || n.scope === filter) &&
    (!q || n.id.toLowerCase().includes(q.toLowerCase()) || n.sentence.toLowerCase().includes(q.toLowerCase()));
  const color = (s: string) => (s === "proposed" ? "var(--p)" : s === "paused" ? "var(--a)" : "var(--g)");
  const hovered = g.nodes.find((n) => n.id === hover);

  return (
    <div className="relative -mx-8 -mb-8 h-[calc(100vh-200px)] min-h-[560px] overflow-hidden border-t border-ln">
      <div className="absolute top-3 left-3 z-[4] flex max-w-[calc(100%-24px)] flex-wrap items-center gap-0.5 rounded-full border border-ln bg-soft p-[3px]" role="group" aria-label="Filter graph">
        {(
          [
            ["all", "All"],
            ["rules", "Rules"],
            ["playbooks", "Playbooks"],
            ["review", "Needs review"],
            ["Personal", "Personal"],
            ["Network", "Network"],
          ] as [Filter, string][]
        ).map(([id, l], i) => (
          <span key={id} className="contents">
            {i === 4 ? <span className="mx-1 h-4 w-px bg-ln" /> : null}
            <button type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className="h-[26px] rounded-full px-2.5 text-xs font-medium text-sub hover:text-ink aria-pressed:bg-ink aria-pressed:text-soft">
              {l}
            </button>
          </span>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search graph" className="ml-1 h-[26px] w-[120px] rounded-full border border-ln bg-transparent px-2.5 text-xs text-ink outline-none" />
      </div>
      <svg viewBox={`0 0 ${g.W} ${g.H}`} className="absolute inset-x-0 top-0 h-[calc(100%-56px)] w-full" role="img" aria-label="Memory graph of rules, playbooks and cases around five signal hubs">
        {g.nodes.filter(visible).map((n) => (
          <g key={n.id} opacity={hover && hover !== n.id ? 0.18 : 1} className="transition-opacity">
            <line x1={n.x} y1={n.y} x2={n.hub.x} y2={n.hub.y} stroke="var(--strong)" strokeWidth={1} />
            {n.cases.map((c, i) => (
              <g key={i}>
                <line x1={n.x} y1={n.y} x2={c.x} y2={c.y} stroke="var(--strong)" strokeDasharray={c.dashed ? "3 3" : undefined} />
                <circle cx={c.x} cy={c.y} r={2.5} fill="var(--sub)" />
              </g>
            ))}
          </g>
        ))}
        <line x1={g.nodes.find((n) => n.id === "R-22")?.x} y1={g.nodes.find((n) => n.id === "R-22")?.y} x2={g.nodes.find((n) => n.id === "P-05")?.x} y2={g.nodes.find((n) => n.id === "P-05")?.y} stroke="var(--r)" strokeDasharray="4 4" opacity={hover ? 0.18 : 0.8} />
        {g.hubs.map((h) => (
          <g key={h.id} opacity={hover ? 0.4 : 1}>
            <circle cx={h.x} cy={h.y} r={h.r} fill="var(--bg)" stroke="var(--strong)" />
            <text x={h.x} y={h.y + 4} textAnchor="middle" className="fill-tx font-mono text-[12px]">
              {h.id}
            </text>
          </g>
        ))}
        {g.nodes.filter(visible).map((n) => (
          <g
            key={n.id}
            role="button"
            tabIndex={0}
            aria-label={`${n.id} · ${n.sentence}`}
            className="cursor-pointer outline-none"
            onMouseEnter={() => setHover(n.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(n.id)}
            onBlur={() => setHover(null)}
            onClick={() => n.kind !== "pb" || n.id === "P-02" ? onOpen(n.id) : undefined}
            onKeyDown={(e) => e.key === "Enter" && onOpen(n.id)}
            opacity={hover && hover !== n.id ? 0.25 : 1}
          >
            {n.kind === "pb" ? <rect x={n.x - 8} y={n.y - 8} width={16} height={16} rx={3} fill={color(n.status)} /> : <circle cx={n.x} cy={n.y} r={n.r} fill={color(n.status)} />}
            <text x={n.x + n.r + 6} y={n.y + 4} className="fill-ink font-mono text-[12px]">
              {n.id === "R-14" ? "R-14 v3 >30%" : n.id}
            </text>
          </g>
        ))}
      </svg>
      {hovered ? (
        <div className="pointer-events-none absolute top-14 right-4 z-[5] max-w-[260px] rounded-md bg-ink px-2 py-1.5 text-xs font-medium text-soft">
          <b className="mr-1.5 font-mono">{hovered.id}</b>
          {hovered.sentence} <i className="font-mono not-italic opacity-70">· {hovered.fires} fires</i>
        </div>
      ) : null}
      <div className="absolute inset-x-0 bottom-0 flex h-14 items-center gap-6 border-t border-ln px-4 text-xs text-sub">
        <span className="flex flex-none items-center gap-3 whitespace-nowrap max-[960px]:hidden">
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-win" />Active</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-review" />Proposed</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-warn" />Paused</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-[2px] bg-win" />Playbook</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-[5px] rounded-full bg-sub" />Case</span>
          <span className="inline-flex items-center gap-1.5"><i className="w-4 border-t border-dashed border-loss" />Conflict</span>
        </span>
        <span className="mx-auto flex max-w-[640px] min-w-0 flex-1 items-center gap-4">
          <span className="font-mono">21 Nov</span>
          <span className="relative h-2 flex-1">
            <span className="absolute inset-y-0 left-0 w-[86%] rounded-sm bg-[color-mix(in_srgb,var(--ink)_40%,transparent)]" />
            <span className="absolute inset-y-0 right-0 w-[14%] rounded-sm bg-[repeating-linear-gradient(135deg,var(--sub)_0_1px,var(--soft)_1px_6px)] opacity-60" />
          </span>
          <span className="font-mono">Now</span>
        </span>
      </div>
    </div>
  );
}
