"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Coin } from "@/components/ui/coin";
import { Tabs } from "@/components/ui/tabs";
import { LANES, axisTicks, layoutBars, watDm, watHm, type Bar, type BarTone, type Lane, type OverviewModel, type TimelineCase } from "@/lib/overview/derive";
import type { OverviewRange } from "@/lib/types";

const TRACK_H = 22;
const TRACK_GAP = 4;
const LANE_PAD = 8;
const TRACKS = 2;
const LANE_H = LANE_PAD * 2 + TRACKS * TRACK_H + (TRACKS - 1) * TRACK_GAP;
const AXIS_H = 40;
const TIP_W = 300;

/** Hatched fill for anything still checking back: blue, the console's checking-back colour. */
export const HATCH: CSSProperties = {
  backgroundImage: "repeating-linear-gradient(135deg, var(--b) 0 1px, transparent 1px 5px)",
  backgroundColor: "var(--bbg)",
};

const TONE: Record<BarTone, string> = {
  recall: "border border-ln bg-soft text-sub",
  take: "border border-ink bg-ink text-on-ink",
  skip: "border border-strong bg-transparent text-tx",
  sent: "border border-ln bg-raise font-mono text-tx",
  pending: "border border-check/60 text-check",
  good: "border border-win bg-win text-on-ink",
  bad: "border border-loss bg-loss text-on-ink",
};

function LegendSwatch({ tone }: { tone: BarTone }) {
  return <i aria-hidden="true" className={`inline-block h-2.5 w-4 rounded-[3px] ${TONE[tone]}`} style={tone === "pending" ? HATCH : undefined} />;
}

const LEGEND: { tone: BarTone; label: string }[] = [
  { tone: "take", label: "Took" },
  { tone: "skip", label: "Skipped" },
  { tone: "sent", label: "Sent on-chain" },
  { tone: "pending", label: "Checking back" },
  { tone: "good", label: "Good call" },
  { tone: "bad", label: "Bad call" },
];

function resultLine(c: TimelineCase): { text: string; tone: string } {
  if (c.bucket === "pending") return { text: "Checking back", tone: "text-check" };
  const usd = c.pnlUsd != null ? `$${Math.abs(Math.round(c.pnlUsd)).toLocaleString("en-US")}` : null;
  if (c.skip === "avoided") return { text: usd ? `Would have lost ${usd}` : "Dump avoided", tone: "text-win" };
  if (c.skip === "missed") return { text: usd ? `Missed ${usd}` : "Runner missed", tone: "text-loss" };
  if (c.bucket === "win") return { text: usd ? `Won ${usd}` : "Win", tone: "text-win" };
  return { text: usd ? `Lost ${usd}` : "Loss", tone: "text-loss" };
}

function sentence(c: TimelineCase): string {
  const verb = c.taken ? (c.decision === "Sized down" ? "took a smaller position in" : "took") : "skipped";
  const why = c.check?.plain ? `: ${c.check.plain}` : c.check?.handle ? ` under ${c.check.handle}` : ", with no rule firing";
  const end = c.bucket === "pending" ? (c.check?.horizon ? ` The ${c.check.horizon} check-back is still running.` : " The check-back is still running.") : "";
  return `Prior ${verb} $${c.token}${why}.${end}`;
}

/** Swimlane timeline: every case in the window from recall to check-back, with "now" on the right. */
export function DecisionTimeline({ model, range, setRange, onOpen }: { model: OverviewModel; range: OverviewRange; setRange: (r: OverviewRange) => void; onOpen: (caseId: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<{ id: string; lane: Lane } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Leave room right of "now" for its chip.
  const axisEnd = model.now + (model.now - model.start) * 0.06;
  const span = axisEnd - model.start;
  const fx = (t: number) => (t - model.start) / span;
  const bars = useMemo(() => (width ? layoutBars(model, width, axisEnd, TRACKS) : []), [model, width, axisEnd]);
  const ticks = useMemo(() => axisTicks(range, model.start, axisEnd), [range, model.start, axisEnd]);
  const byId = useMemo(() => new Map(model.cases.map((c) => [c.id, c])), [model.cases]);
  const order = model.cases.map((c) => c.id);
  const rover = active && byId.has(active) ? active : (order.at(-1) ?? null);

  const hovered = hover ? byId.get(hover.id) : undefined;
  const hoverBar = hover ? bars.find((b) => b.caseId === hover.id && b.lane === hover.lane) : undefined;
  const laneIndex = (l: Lane) => LANES.findIndex((x) => x.id === l);
  const nowX = fx(model.now);
  const height = LANES.length * LANE_H;

  const move = (from: string, dir: number | "home" | "end") => {
    const i = order.indexOf(from);
    const j = dir === "home" ? 0 : dir === "end" ? order.length - 1 : Math.min(order.length - 1, Math.max(0, i + dir));
    const id = order[j];
    if (!id) return;
    setActive(id);
    buttons.current.get(id)?.focus();
  };

  const barEl = (b: Bar) => {
    const c = byId.get(b.caseId)!;
    const top = laneIndex(b.lane) * LANE_H + LANE_PAD + b.track * (TRACK_H + TRACK_GAP);
    const dim = hover && hover.id !== b.caseId;
    const isRover = b.lane === "decision" && b.caseId === rover;
    const r = resultLine(c);
    return (
      <button
        key={b.key}
        ref={b.lane === "decision" ? (el) => void (el ? buttons.current.set(b.caseId, el) : buttons.current.delete(b.caseId)) : undefined}
        type="button"
        tabIndex={isRover ? 0 : -1}
        aria-hidden={b.lane === "decision" ? undefined : true}
        aria-label={b.lane === "decision" ? `${c.taken ? "Took" : "Skipped"} $${c.token}, ${watDm(c.decidedMs)} ${watHm(c.decidedMs)} WAT, ${r.text}${c.check?.handle ? `, ${c.check.handle}` : ""}. Open case.` : undefined}
        onMouseEnter={() => setHover({ id: b.caseId, lane: b.lane })}
        onMouseLeave={() => setHover(null)}
        onFocus={() => (setHover({ id: b.caseId, lane: b.lane }), setActive(b.caseId))}
        onBlur={() => setHover(null)}
        onClick={() => onOpen(b.caseId)}
        onKeyDown={(e) => {
          if (b.lane !== "decision") return;
          const k = e.key;
          if (k === "ArrowRight" || k === "ArrowLeft" || k === "Home" || k === "End") {
            e.preventDefault();
            move(b.caseId, k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : k === "Home" ? "home" : "end");
          } else if (k === "Escape") setHover(null);
        }}
        className={`absolute flex items-center overflow-hidden rounded-[6px] px-2 text-left text-[11px] leading-none font-medium whitespace-nowrap transition-opacity duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 focus-visible:ring-offset-bg ${TONE[b.tone]} ${dim ? "opacity-25" : ""} ${b.label ? "" : "px-0"}`}
        style={{ left: `${b.x0 * 100}%`, width: `${(b.x1 - b.x0) * 100}%`, top, height: TRACK_H, ...(b.tone === "pending" ? HATCH : null) }}
      >
        {b.label ? <span className={b.tone === "sent" ? "" : "truncate"}>{b.label}</span> : null}
      </button>
    );
  };

  // Tooltip: below the bar on the top lanes, above it on the lower ones, kept inside the card.
  let tip: React.ReactNode = null;
  if (hovered && hoverBar && width) {
    const li = laneIndex(hoverBar.lane);
    const barTop = li * LANE_H + LANE_PAD + hoverBar.track * (TRACK_H + TRACK_GAP);
    const left = Math.min(Math.max(0, hoverBar.x0 * width), Math.max(0, width - TIP_W));
    const below = li < 2;
    const r = resultLine(hovered);
    tip = (
      <div
        role="tooltip"
        className="pointer-events-none absolute z-20 rounded-xl border border-ln bg-surface p-4 text-sm"
        style={{ left, width: Math.min(TIP_W, width), ...(below ? { top: barTop + TRACK_H + 8 } : { bottom: height - barTop + 8 }) }}
      >
        <p className="flex items-center gap-2 font-semibold text-ink">
          <Coin coin={hovered.coin} size={18} />${hovered.token}
          <span className="font-normal text-sub">· {hovered.taken ? (hovered.decision === "Sized down" ? "Sized down" : "Took") : "Skipped"}</span>
          {hovered.check?.handle ? <span className="ml-auto font-mono text-xs font-normal text-sub">{hovered.check.handle}</span> : null}
        </p>
        <p className="mt-2 leading-5 text-tx">{sentence(hovered)}</p>
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-sub">
          <span className={r.tone}>{r.text}</span>
          <span>
            {watDm(hovered.decidedMs)} {watHm(hovered.decidedMs)} WAT
          </span>
          {hovered.txSig ? <span>tx {hovered.txSig.slice(0, 4)}…{hovered.txSig.slice(-4)}</span> : null}
        </p>
      </div>
    );
  }

  return (
    <section aria-labelledby="ov-tl" className="min-w-0 rounded-2xl border border-ln p-6 max-[640px]:p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 id="ov-tl" className="text-base leading-6 font-semibold tracking-[-0.2px] text-ink">
            Decision timeline
          </h2>
          <p className="text-sub">Each case from recall to check-back. Hover a bar for the detail, click to open the case.</p>
        </div>
        <Tabs<OverviewRange>
          variant="sans"
          label="Range"
          value={range}
          onChange={setRange}
          className="max-[640px]:[&>button]:min-h-11 max-[640px]:[&>button]:px-4"
          items={[
            { id: "24h", label: "24h" },
            { id: "7d", label: "7d" },
            { id: "30d", label: "30d" },
          ]}
        />
      </div>
      <ul aria-label="Legend" className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-sub">
        {LEGEND.map((l) => (
          <li key={l.tone} className="flex items-center gap-1.5">
            <LegendSwatch tone={l.tone} />
            {l.label}
          </li>
        ))}
      </ul>

      <div className="-mx-6 mt-5 overflow-x-auto px-6 max-[640px]:-mx-4 max-[640px]:px-4">
        <div className="grid min-w-[560px] grid-cols-[84px_minmax(0,1fr)] max-[640px]:grid-cols-[72px_minmax(0,1fr)]">
          <ul aria-hidden="true">
            {LANES.map((l) => (
              <li key={l.id} className="flex items-center text-xs font-medium text-sub" style={{ height: LANE_H }}>
                {l.label}
              </li>
            ))}
          </ul>
          <div ref={wrap} className="relative" style={{ height: height + AXIS_H }} role="group" aria-label={`Cases in the ${range} window. Use the arrow keys to move between decisions, Enter to open one.`}>
            {/* lane hairlines and round-time gridlines */}
            {LANES.map((l, i) => (
              <div key={l.id} aria-hidden="true" className="absolute inset-x-0 border-t border-ln" style={{ top: i * LANE_H }} />
            ))}
            <div aria-hidden="true" className="absolute inset-x-0 border-t border-ln" style={{ top: height }} />
            {ticks.map((t) => (
              <div key={t.label + t.x} aria-hidden="true">
                <div className="absolute border-l border-dashed border-ln" style={{ left: `${t.x * 100}%`, top: 0, height }} />
                <span className="absolute -translate-x-1/2 font-mono text-[11px] whitespace-nowrap text-sub" style={{ left: `${t.x * 100}%`, top: height + 8 }}>
                  {t.label}
                </span>
              </div>
            ))}

            {model.cases.length === 0 ? (
              <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-sub" style={{ marginTop: -AXIS_H / 2 }}>
                No case was decided in this window. Try a longer range.
              </p>
            ) : null}

            {/* the hovered case, joined across its lanes */}
            {hovered ? (
              <div aria-hidden="true" className="pointer-events-none absolute border-l border-dotted border-sub" style={{ left: `${fx(hovered.decidedMs) * 100}%`, top: LANE_H / 2, height: height - LANE_H }} />
            ) : null}

            {/* ticks under labelled bars, so a crowded window never covers a label */}
            {[...bars].sort((a, z) => Number(!!a.label) - Number(!!z.label)).map(barEl)}

            {/* now */}
            <div aria-hidden="true" className="pointer-events-none absolute w-px bg-ink" style={{ left: `${nowX * 100}%`, top: -4, height: height + 4 }}>
              <span className="absolute -top-1 -left-[3.5px] h-2 w-2 rounded-full bg-ink" />
            </div>
            <span className="absolute -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] leading-4 text-on-ink" style={{ left: `${nowX * 100}%`, top: height + 5 }}>
              Now {watHm(model.now)}
            </span>
            {tip}
          </div>
        </div>
      </div>
    </section>
  );
}
