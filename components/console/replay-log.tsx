"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { forkSpan, replayEvents, type ReplayChip, type ReplayEvent, type ReplayTone } from "@/lib/data/replay-events";
import { watLong } from "@/lib/time";
import type { CaseDetail } from "@/lib/types";

const STEP_MS = 180;
const ROW_MID = 13;
const laneX = (lane: number) => 8 + 8 * lane;

type Item = { kind: "label"; phase: string; key: string } | { kind: "event"; e: ReplayEvent; n: number; key: string };

/** The flat list the log draws: a phase label before the first event of each phase. */
function itemsOf(events: ReplayEvent[]): Item[] {
  const items: Item[] = [];
  let phase = "";
  events.forEach((e, n) => {
    if (e.phase !== phase) {
      phase = e.phase;
      items.push({ kind: "label", phase, key: `label-${phase}` });
    }
    items.push({ kind: "event", e, n, key: e.id });
  });
  return items;
}

const DOT: Record<ReplayTone, string> = {
  ok: "bg-[var(--bar)]",
  idle: "border border-sub bg-surface",
  fail: "bg-loss",
  review: "bg-review",
  check: "border-[1.5px] border-[var(--bar)] bg-surface",
  win: "bg-win",
};

const CHIP_TONE: Record<NonNullable<ReplayChip["tone"]>, string> = {
  win: "bg-win-bg text-win",
  loss: "bg-loss-bg text-loss",
  check: "bg-check-bg text-check",
  review: "bg-review-bg text-review",
};

function Chip({ c, onOpenRule, onOpenCase }: { c: ReplayChip; onOpenRule: (id: string) => void; onOpenCase: (id: string) => void }) {
  const cls = `inline-flex h-5 max-w-[140px] shrink-0 items-center truncate rounded-[4px] px-1.5 text-[11px] leading-5 ${c.tone ? CHIP_TONE[c.tone] : "bg-soft text-ink"} ${c.mono ? "font-mono" : ""}`;
  if (c.href)
    return (
      <a href={c.href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:underline`} title="View on Solscan" aria-label={`Transaction ${c.label}, view on Solscan`}>
        {c.label}
      </a>
    );
  if (c.kind === "rule" && c.target)
    return (
      <button type="button" className={`${cls} hover:text-ink`} onClick={() => onOpenRule(c.target!)} aria-label={`Open ${c.label}`}>
        {c.label}
      </button>
    );
  if (c.kind === "case" && c.target)
    return (
      <button type="button" className={`${cls} hover:text-ink`} onClick={() => onOpenCase(c.target!)} aria-label={`Open the nearest case, ${c.target}`}>
        {c.label}
      </button>
    );
  return <span className={cls}>{c.label}</span>;
}

/** Left rail for one item: the main line, the recall forks and the event's dot. */
function Rail({ idx, last, item, laneStart, merge, lanes, current, reached }: { idx: number; last: number; item: Item; laneStart: Map<number, number>; merge: number; lanes: number; current: boolean; reached: boolean }) {
  const x0 = laneX(0);
  const ink = reached ? "var(--bar)" : "var(--ln)";
  const line = reached ? "bg-[var(--bar)]" : "bg-ln";
  const parts: React.ReactNode[] = [];
  const first = idx === 0;
  const isLast = idx === last;
  parts.push(<span key="m" className={`absolute w-px ${line}`} style={{ left: x0, top: first ? ROW_MID : 0, bottom: isLast ? `calc(100% - ${ROW_MID}px)` : 0 }} />);
  for (let l = 1; l <= lanes; l++) {
    const start = laneStart.get(l);
    if (start == null || idx < start || idx > merge || start > last) continue;
    const xl = laneX(l);
    if (idx === start) {
      parts.push(
        <svg key={`s${l}`} className="absolute left-0 top-0 overflow-visible" width={xl + 2} height={ROW_MID} aria-hidden>
          <path d={`M ${x0 + 0.5} 0 C ${x0 + 0.5} 8, ${xl + 0.5} 5, ${xl + 0.5} ${ROW_MID}`} fill="none" stroke={ink} strokeWidth="1" />
        </svg>,
      );
      if (idx < merge && !isLast) parts.push(<span key={`sl${l}`} className={`absolute w-px ${line}`} style={{ left: xl, top: ROW_MID, bottom: 0 }} />);
    } else if (idx === merge) {
      parts.push(
        <svg key={`e${l}`} className="absolute left-0 top-0 overflow-visible" width={xl + 2} height={ROW_MID} aria-hidden>
          <path d={`M ${xl + 0.5} 0 C ${xl + 0.5} 8, ${x0 + 0.5} 5, ${x0 + 0.5} ${ROW_MID}`} fill="none" stroke={ink} strokeWidth="1" />
        </svg>,
      );
    } else {
      parts.push(<span key={`l${l}`} className={`absolute w-px ${line}`} style={{ left: xl, top: 0, bottom: isLast ? `calc(100% - ${ROW_MID}px)` : 0 }} />);
    }
  }
  if (item.kind === "event") {
    const x = laneX(item.e.lane);
    parts.push(
      current ? (
        <span key="d" className="absolute size-[9px] rounded-full border-[1.5px] border-[var(--bar)] bg-surface" style={{ left: x - 4, top: ROW_MID - 4 }} />
      ) : (
        <span key="d" className={`absolute size-[5px] rounded-full ${reached ? DOT[item.e.tone] : "border border-ln bg-surface"}`} style={{ left: x - 2, top: ROW_MID - 2 }} />
      ),
    );
  }
  return (
    <span className="relative w-11 shrink-0 self-stretch" aria-hidden>
      {parts}
    </span>
  );
}

/** Dot-matrix progress: blue while the replay plays, then green (matched), red (lookahead) or grey (not run). */
function DotBar({ pct, state }: { pct: number; state: "working" | "passed" | "failed" | "not_run" }) {
  const box = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(120);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => e && setCols(Math.max(20, Math.floor((e.contentRect.width + 2) / 5))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const on = Math.round((pct / 100) * cols);
  const fill = state === "working" ? "bg-[var(--bar)]" : state === "passed" ? "bg-win" : state === "failed" ? "bg-loss" : "bg-sub";
  return (
    <div ref={box} className="grid grid-flow-col grid-rows-3 gap-[2px]" style={{ gridTemplateColumns: `repeat(${cols}, 3px)` }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      {Array.from({ length: cols * 3 }, (_, i) => {
        const col = Math.floor(i / 3);
        // a ragged leading edge, like a scan still landing
        const edge = state === "working" && col === on && i % 2 === 0;
        return <span key={i} className={`size-[3px] rounded-[1px] ${col < on || edge ? fill : "bg-ln"} ${edge ? "opacity-60" : ""}`} />;
      })}
    </div>
  );
}

const STATUS: Record<"working" | "passed" | "failed" | "not_run", [string, string]> = {
  working: ["Replaying", "bg-check-bg text-check"],
  passed: ["Matched", "bg-win-bg text-win"],
  failed: ["Lookahead found", "bg-loss-bg text-loss"],
  not_run: ["Not replayed", "bg-soft text-sub"],
};

/**
 * The case replay as an activity log. Every step is listed from the start, waiting in grey, and
 * each one lights up in turn on a rail that forks for each recalled rule and merges back at the
 * decision. A dot-matrix bar fills as it plays. Restarts when `runId` changes.
 */
export function ReplayLog({ detail, runId, busy, onOpenRule, onOpenCase }: { detail: CaseDetail; runId: number; busy?: boolean; onOpenRule: (id: string) => void; onOpenCase: (id: string) => void }) {
  const events = useMemo(() => replayEvents(detail), [detail]);
  const items = useMemo(() => itemsOf(events), [events]);
  const [shown, setShown] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(items.length);
      return;
    }
    setShown(0);
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      // a phase label and its first event light up together
      if (items[n - 1]?.kind === "label") n += 1;
      setShown(Math.min(n, items.length));
      if (n >= items.length) window.clearInterval(id);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [items, runId, detail.id]);

  const playing = shown < items.length;
  const working = playing || !!busy;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const row = el.querySelector<HTMLElement>(`[data-idx="${Math.max(0, shown - 1)}"]`);
    if (row) el.scrollTo({ top: Math.max(0, row.offsetTop - el.clientHeight + row.offsetHeight + 24) });
  }, [shown, playing]);

  const span = forkSpan(events);
  const itemIndexOf = (n: number) => items.findIndex((it) => it.kind === "event" && it.n === n);
  const laneStart = new Map<number, number>();
  if (span)
    events.forEach((e, n) => {
      if (e.lane > 0 && !laneStart.has(e.lane)) laneStart.set(e.lane, itemIndexOf(n));
    });
  const merge = span ? itemIndexOf(span.merge) : -1;
  const last = items.length - 1;
  const reachedEvents = items.slice(0, shown).filter((it) => it.kind === "event").length;
  const state = working ? "working" : detail.audit.state;
  const [statusWord, statusTone] = STATUS[state];
  const recallMs = detail.trace.reduce((a, s) => a + s.ms, 0);
  const decided = detail.decidedAt && !Number.isNaN(Date.parse(detail.decidedAt)) ? watLong(detail.decidedAt) : null;

  return (
    <div className="rounded-[10px] border border-ln bg-surface" data-testid="replay-log">
      <div className="flex items-center gap-2 px-3.5 pt-3 text-xs">
        <span className="font-medium text-ink">Replay</span>
        <span className="min-w-0 truncate text-sub">{detail.token ? `$${detail.token}` : detail.id}</span>
        <span className={`ml-auto inline-flex h-5 shrink-0 items-center rounded-[4px] px-1.5 font-mono text-[11px] ${statusTone}`} aria-live="polite">
          {statusWord}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-3 px-3.5 pb-3 pt-2.5 text-xs">
        <div className="min-w-0">
          <dt className="text-[11px] text-sub">Decided</dt>
          <dd className="truncate font-mono text-ink">{decided ?? "—"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-sub">Recall</dt>
          <dd className="font-mono text-ink">{recallMs ? `${recallMs} ms` : "—"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-sub">Steps</dt>
          <dd className="font-mono text-ink">
            {reachedEvents} of {events.length}
          </dd>
        </div>
      </dl>
      <div className="mx-2 rounded-[8px] bg-raise px-2.5 py-2">
        <div className="mb-1.5 flex text-[11px]">
          <span className="text-ink">{working ? "Replaying at the cutoff" : "Replayed at the cutoff"}</span>
          <span className="ml-auto font-mono text-sub">{working ? "Working" : `${events.length} events`}</span>
        </div>
        <DotBar pct={items.length ? (shown / items.length) * 100 : 100} state={state} />
      </div>
      <div ref={scroller} className="relative max-h-[420px] overflow-y-auto px-2 py-2" role="list" aria-label="Replay, step by step">
        {items.map((it, idx) => {
          const reached = idx < shown;
          const current = playing && idx === shown - 1;
          return (
            <Fragment key={it.key}>
              {it.kind === "label" ? (
                <div data-idx={idx} className="flex min-h-[24px] items-end">
                  <Rail idx={idx} last={last} item={it} laneStart={laneStart} merge={merge} lanes={span?.lanes ?? 0} current={false} reached={reached} />
                  <span className="pb-1 text-[11px] text-sub">{it.phase}</span>
                </div>
              ) : (
                <div data-idx={idx} className={`flex transition-opacity duration-150 ${reached ? "" : "opacity-40"} ${current ? "rlog-in" : ""}`} role="listitem">
                  <Rail idx={idx} last={last} item={it} laneStart={laneStart} merge={merge} lanes={span?.lanes ?? 0} current={current} reached={reached} />
                  <div className="min-w-0 flex-1 pb-1">
                    <div className="flex min-h-[26px] items-center gap-1.5 text-xs">
                      <span className={`shrink-0 font-medium ${!reached || it.e.tone === "idle" ? "text-sub" : "text-ink"}`}>{it.e.actor}</span>
                      <span className={`min-w-0 truncate ${!reached || it.e.tone === "idle" ? "text-sub" : "text-tx"}`}>{reached ? it.e.text : "waiting"}</span>
                      {reached
                        ? it.e.chips.map((c) => <Chip key={`${c.kind}-${c.label}`} c={c} onOpenRule={onOpenRule} onOpenCase={onOpenCase} />)
                        : null}
                      {reached && it.e.tail ? <span className="shrink-0 font-mono text-[11px] text-sub">{it.e.tail}</span> : null}
                      <span className="ml-auto shrink-0 pl-2 font-mono text-[11px] text-sub">{reached ? it.e.time : ""}</span>
                    </div>
                    {reached && it.e.note ? <p className="rlog-in mb-1 mr-2 rounded-[10px] bg-soft px-2.5 py-2 text-xs leading-[18px] text-tx">{it.e.note}</p> : null}
                  </div>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
