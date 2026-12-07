/**
 * Overview derivations: the swimlane timeline, the outcome mix and the memory waffle, all read from
 * case rows and their check-backs. Pure, so the screen and the unit tests share one reading.
 * Nothing here invents a case: every item maps to one Case the caller passed in.
 */
import type { Case, CheckBack, OverviewRange } from "@/lib/types";
import { apiTimeMs } from "@/lib/time";

export const RANGE_MS: Record<OverviewRange, number> = { "24h": 86_400_000, "7d": 7 * 86_400_000, "30d": 30 * 86_400_000 };
export const RANGE_WORDS: Record<OverviewRange, string> = { "24h": "last 24 hours", "7d": "last 7 days", "30d": "last 30 days" };

/** Where a case stands: a taken trade that won or lost, a skip that settled, or still checking back. */
export type Bucket = "win" | "loss" | "skip" | "pending";
/** How a settled skip turned out: it would have lost (avoided) or it went up (missed). */
export type SkipResult = "avoided" | "missed" | null;

/** What the check-back for a case knows: when it is due, when it settled, and what decided the trade. */
export interface CheckInfo {
  id: string | null;
  dueMs: number | null;
  checkedMs: number | null;
  /** Rule or playbook handle that decided it ("R-14"), when the decider was one. */
  handle: string | null;
  /** One plain sentence on why ("the top 10 holders owned 34%, over R-14's 30% limit"). */
  plain: string | null;
  horizon: string | null;
}

export interface TimelineCase {
  id: string;
  coin: string;
  token: string;
  decision: Case["decision"];
  outcome: Case["outcome"];
  taken: boolean;
  bucket: Bucket;
  skip: SkipResult;
  /** Settled good (win, avoided) or bad (loss, missed); null while pending. */
  good: boolean | null;
  pnlUsd: number | null;
  decidedMs: number;
  needsReview: boolean;
  /** On-chain signature when the trade was sent. */
  txSig: string | null;
  check: CheckInfo | null;
}

export const isSkip = (d: Case["decision"]) => d === "Skip";

function classify(c: Case): Pick<TimelineCase, "bucket" | "skip" | "good"> {
  const settled = c.outcome !== "Checking back";
  if (!settled) return { bucket: "pending", skip: null, good: null };
  if (isSkip(c.decision)) {
    const missed = c.outcome === "Runner missed" || c.outcome === "Win" || (c.outcome !== "Dump avoided" && c.outcome !== "Rug" && (c.pnlUsd ?? 0) > 0);
    return { bucket: "skip", skip: missed ? "missed" : "avoided", good: !missed };
  }
  const lost = c.outcome === "Loss" || c.outcome === "Rug" || (c.outcome !== "Win" && (c.pnlUsd ?? 0) < 0);
  return { bucket: lost ? "loss" : "win", skip: null, good: !lost };
}

/** Check-back facts per case id, from the joined check-backs list. */
export function checkIndex(cbs: readonly CheckBack[]): Map<string, CheckInfo> {
  const m = new Map<string, CheckInfo>();
  for (const cb of cbs) {
    if (m.has(cb.caseId)) continue;
    const due = apiTimeMs(cb.dueAt);
    const checked = cb.timeline.checked ? apiTimeMs(cb.timeline.checked) : NaN;
    const rulish = cb.decidedBy.kind === "rule" || cb.decidedBy.kind === "playbook";
    m.set(cb.caseId, {
      id: cb.id,
      dueMs: Number.isNaN(due) ? null : due,
      checkedMs: Number.isNaN(checked) ? null : checked,
      handle: rulish && cb.decidedBy.handle ? cb.decidedBy.handle.replace(/^(rule|playbook|screen|neighbour):/, "") : null,
      plain: cb.decidedBy.plain || null,
      horizon: cb.horizon || null,
    });
  }
  return m;
}

export function toTimelineCase(c: Case, check: CheckInfo | null): TimelineCase | null {
  const decidedMs = apiTimeMs(c.decidedAt);
  if (Number.isNaN(decidedMs)) return null;
  return {
    id: c.id,
    coin: c.coin,
    token: c.token,
    decision: c.decision,
    outcome: c.outcome,
    taken: !isSkip(c.decision),
    ...classify(c),
    pnlUsd: c.pnlUsd,
    decidedMs,
    needsReview: c.needsReview,
    txSig: c.proof?.txSig ?? null,
    check,
  };
}

export interface OverviewModel {
  range: OverviewRange;
  start: number;
  now: number;
  /** Cases decided inside the window, oldest first. */
  cases: TimelineCase[];
  counts: Record<Bucket, number>;
  taken: number;
  skipped: number;
  /** Settled skips that would have lost. */
  avoided: number;
  missed: number;
  settled: number;
  /** Win rate of settled taken trades, 0 to 100, or null with none settled. */
  winRate: number | null;
  /** What the avoided skips would have lost, in USD (positive). */
  avoidedUsd: number;
  lastDecisionMs: number | null;
  /** Soonest pending check-back due after now, in minutes; null when none is pending. */
  nextCheckMin: number | null;
  overdue: number;
  /** False when the case list may not reach back to the window start (the API page was full). */
  complete: boolean;
}

/**
 * The window's model. `pageFull` says the case list stopped at the API page limit, so cases older
 * than the oldest one fetched may be missing from the window.
 */
export function buildModel(all: readonly TimelineCase[], range: OverviewRange, now: number, pageFull = false): OverviewModel {
  const start = now - RANGE_MS[range];
  const cases = all.filter((c) => c.decidedMs >= start && c.decidedMs <= now).sort((a, b) => a.decidedMs - b.decidedMs);
  const counts: Record<Bucket, number> = { win: 0, loss: 0, skip: 0, pending: 0 };
  let avoided = 0;
  let missed = 0;
  let avoidedUsd = 0;
  for (const c of cases) {
    counts[c.bucket]++;
    if (c.skip === "avoided") {
      avoided++;
      avoidedUsd += Math.abs(c.pnlUsd ?? 0);
    }
    if (c.skip === "missed") missed++;
  }
  const skipped = cases.filter((c) => !c.taken).length;
  const decidedSettled = counts.win + counts.loss;
  let next: number | null = null;
  let overdue = 0;
  for (const c of all) {
    if (c.bucket !== "pending" || c.check?.dueMs == null) continue;
    const m = Math.round((c.check.dueMs - now) / 60_000);
    if (m < 0) overdue++;
    else if (next == null || m < next) next = m;
  }
  const oldest = all.reduce((m, c) => Math.min(m, c.decidedMs), Infinity);
  return {
    range,
    start,
    now,
    cases,
    counts,
    taken: cases.length - skipped,
    skipped,
    avoided,
    missed,
    settled: cases.length - counts.pending,
    winRate: decidedSettled ? (counts.win / decidedSettled) * 100 : null,
    avoidedUsd,
    lastDecisionMs: all.reduce<number | null>((m, c) => (c.decidedMs <= now && (m == null || c.decidedMs > m) ? c.decidedMs : m), null),
    nextCheckMin: next,
    overdue,
    complete: !pageFull || oldest <= start,
  };
}

/* ---------- swimlane layout ---------- */

export type Lane = "recall" | "decision" | "execution" | "checkback";
export const LANES: { id: Lane; label: string }[] = [
  { id: "recall", label: "Recall" },
  { id: "decision", label: "Decision" },
  { id: "execution", label: "Execution" },
  { id: "checkback", label: "Check-back" },
];

export type BarTone = "recall" | "take" | "skip" | "sent" | "pending" | "good" | "bad";

export interface Bar {
  key: string;
  caseId: string;
  lane: Lane;
  /** 0..1 along the axis. */
  x0: number;
  x1: number;
  /** Sub-row inside the lane, 0 first. */
  track: number;
  tone: BarTone;
  /** Short text inside the bar when it fits; empty for a compact tick. */
  label: string;
}

const CHAR_PX = 7;
const PAD_PX = 18;
const TICK_PX = 6;
const GAP_PX = 3;

/**
 * Lays bars on the lanes for a track `widthPx` wide. Point events (recall, decision, execution) are
 * pills sized to their label; a check-back runs from the decision to when it settled, or is hatched
 * to its due time (or now, when overdue) while pending. Bars that collide move to a second track;
 * when both are full they shrink to a tick, so nothing hides another case's label.
 */
export function layoutBars(m: OverviewModel, widthPx: number, axisEnd: number, tracks = 2): Bar[] {
  const span = Math.max(1, axisEnd - m.start);
  const fx = (t: number) => Math.min(1, Math.max(0, (t - m.start) / span));
  const px = (frac: number) => frac * widthPx;
  const bars: Bar[] = [];
  for (const lane of LANES) {
    const ends: number[] = Array.from({ length: tracks }, () => -Infinity);
    for (const c of m.cases) {
      let t0 = c.decidedMs;
      let t1 = c.decidedMs;
      let tone: BarTone;
      let label = `$${c.token}`;
      if (lane.id === "recall") {
        t0 = c.decidedMs - 60_000;
        tone = "recall";
        label = c.check?.handle ?? "Recall";
      } else if (lane.id === "decision") {
        tone = c.taken ? "take" : "skip";
        label = `${c.taken ? (c.decision === "Sized down" ? "Sized" : "Took") : "Skip"} $${c.token}`;
      } else if (lane.id === "execution") {
        if (!c.taken || !c.txSig) continue;
        tone = "sent";
        label = `${c.txSig.slice(0, 4)}…`;
      } else {
        tone = c.bucket === "pending" ? "pending" : c.good ? "good" : "bad";
        const end = c.check?.checkedMs ?? c.check?.dueMs ?? null;
        if (c.bucket === "pending") t1 = Math.max(c.decidedMs, c.check?.dueMs != null && c.check.dueMs > m.now ? c.check.dueMs : m.now);
        else if (end != null) t1 = Math.max(c.decidedMs, Math.min(end, m.now));
        label = c.bucket === "pending" ? `$${c.token}` : c.skip === "avoided" ? "Avoided" : c.skip === "missed" ? "Missed" : c.bucket === "win" ? "Win" : "Loss";
      }
      const x0 = fx(t0);
      const x1 = Math.min(fx(axisEnd), fx(t1));
      const want = Math.max(px(x1) - px(x0), label.length * CHAR_PX + PAD_PX);
      const start = px(x0);
      let track = ends.findIndex((e) => e + GAP_PX <= start);
      let text = label;
      let width = want;
      if (track < 0) {
        // No room for a label: a tick on whichever track frees up first, overlap allowed.
        track = ends.indexOf(Math.min(...ends));
        text = "";
        width = Math.max(px(x1) - px(x0), TICK_PX);
      }
      // Keep the bar inside the track; a pill near the right edge slides left.
      let s = start;
      if (s + width > widthPx) s = Math.max(0, widthPx - width);
      ends[track] = Math.max(ends[track]!, s + width);
      bars.push({ key: `${lane.id}:${c.id}`, caseId: c.id, lane: lane.id, x0: s / widthPx, x1: (s + width) / widthPx, track, tone, label: text });
    }
  }
  return bars;
}

/* ---------- axis ---------- */

const TZ = "Africa/Lagos";
const hhmm = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const dayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric" });
const dm = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short" });
const WAT_OFFSET = 3_600_000;

/** Axis ticks on round WAT hours or days, as fractions of the axis. */
export function axisTicks(range: OverviewRange, start: number, axisEnd: number): { x: number; label: string }[] {
  const step = range === "24h" ? 4 * 3_600_000 : range === "7d" ? 86_400_000 : 5 * 86_400_000;
  const unit = range === "24h" ? 3_600_000 : 86_400_000;
  // First tick on a round WAT boundary at or after the start.
  let t = Math.ceil((start + WAT_OFFSET) / unit) * unit - WAT_OFFSET;
  if (range === "24h") while (((t + WAT_OFFSET) / 3_600_000) % 4 !== 0) t += 3_600_000;
  const span = axisEnd - start;
  const out: { x: number; label: string }[] = [];
  for (; t <= axisEnd; t += step) {
    const x = (t - start) / span;
    if (x < 0.03 || x > 0.9) continue;
    const d = new Date(t);
    out.push({ x, label: range === "24h" ? hhmm.format(d) : range === "7d" ? dayFmt.format(d).replace(",", "") : dm.format(d) });
  }
  return out;
}

export const watHm = (ms: number) => hhmm.format(new Date(ms));
export const watDm = (ms: number) => dm.format(new Date(ms));
