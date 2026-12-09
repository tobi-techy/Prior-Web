/**
 * The case replay as an activity log: every step from recall to the lookahead audit, in order,
 * grouped by phase. Pure, so the panel and the tests share one reading of a case.
 */
import { proofLabel, statusLabel } from "@/lib/proof";
import { watTime } from "@/lib/time";
import type { CaseDetail } from "@/lib/types";

export type ReplayPhase = "Recall" | "Check" | "Decide" | "Execute" | "Check back" | "Learn";
export const PHASES: ReplayPhase[] = ["Recall", "Check", "Decide", "Execute", "Check back", "Learn"];

/** ok blue, idle grey, fail red, review pink, check blue ring, win green. */
export type ReplayTone = "ok" | "idle" | "fail" | "review" | "check" | "win";

export interface ReplayChip {
  label: string;
  kind: "rule" | "case" | "tx" | "token" | "count" | "status";
  /** Rule handle or case id the chip opens. */
  target?: string;
  href?: string;
  tone?: "win" | "loss" | "check" | "review";
  mono?: boolean;
}

export interface ReplayEvent {
  id: string;
  phase: ReplayPhase;
  actor: string;
  text: string;
  chips: ReplayChip[];
  /** Mono tail after the chips ("+1.0 pts over", "filled 100%"). */
  tail?: string;
  note?: string;
  tone: ReplayTone;
  /** 0 is the main rail; 1 to 3 are the recall forks. */
  lane: number;
  /** WAT wall clock, "11:31", or "" when unknown. */
  time: string;
}

/** Most recall forks drawn side by side; the rest fold into one row on the last lane. */
export const MAX_LANES = 3;

const time = (iso: string | undefined) => {
  if (!iso) return "";
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? "" : watTime(iso);
};

const DECIDE_VERB: Record<string, string> = { Buy: "bought", Skip: "skipped", "Sized down": "bought less of", Sell: "sold", "Bet yes": "bet yes on", "Bet no": "bet no on", Long: "went long", Short: "went short", Close: "closed" };

/** Every replay row for one case, in the order it happened. */
export function replayEvents(d: CaseDetail): ReplayEvent[] {
  const t = time(d.decidedAt);
  const out: ReplayEvent[] = [];
  const push = (e: Omit<ReplayEvent, "time"> & { time?: string }) => out.push({ time: t, ...e });

  // Recall
  push({
    id: "similar",
    phase: "Recall",
    actor: "Prior",
    text: "pulled similar settled cases",
    chips: [{ label: `${d.similarCases} case${d.similarCases === 1 ? "" : "s"}`, kind: "count", mono: true, ...(d.nearest[0] ? { kind: "case" as const, target: d.nearest[0].caseId } : {}) }],
    tone: "ok",
    lane: 0,
  });
  const shown = d.recalled.slice(0, MAX_LANES);
  const extra = d.recalled.length - shown.length;
  shown.forEach((r, i) => {
    const matched = r.result === "Matched";
    push({
      id: `recall-${r.id}`,
      phase: "Recall",
      actor: "Prior",
      text: `recalled ${r.text.charAt(0).toLowerCase()}${r.text.slice(1)}${matched ? "" : ", did not fire"}`,
      chips: [{ label: r.id, kind: "rule", target: r.id, mono: true }],
      tone: matched ? "ok" : "idle",
      lane: i + 1,
    });
  });
  if (extra > 0) push({ id: "recall-more", phase: "Recall", actor: "Prior", text: `recalled ${extra} more`, chips: [], tone: "idle", lane: MAX_LANES });

  // Check
  const tripped = d.inputs.filter((i) => i.result === "tripped");
  for (const i of tripped)
    push({
      id: `check-${i.signal}`,
      phase: "Check",
      actor: i.plain,
      text: `was ${i.value}, limit ${i.threshold.replace(/^[<>]=?\s*/, "")}`,
      chips: i.ruleId ? [{ label: i.ruleId, kind: "rule", target: i.ruleId, mono: true, tone: "review" }] : [],
      tail: i.margin === "—" ? undefined : i.margin,
      tone: "fail",
      lane: 0,
    });
  const passed = d.inputs.length - tripped.length;
  if (passed > 0 || !tripped.length)
    push({ id: "check-passed", phase: "Check", actor: tripped.length ? `${passed} other check${passed === 1 ? "" : "s"}` : `${passed} check${passed === 1 ? "" : "s"}`, text: "passed", chips: [], tone: "ok", lane: 0 });

  // Decide
  const decision = d.decision ?? "Buy";
  push({
    id: "decide",
    phase: "Decide",
    actor: "Agent",
    text: DECIDE_VERB[decision] ?? decision.toLowerCase(),
    chips: d.token ? [{ label: `$${d.token}`, kind: "token" }] : [],
    note: d.review?.reason,
    tone: d.review ? "review" : "ok",
    lane: 0,
  });

  // Execute
  const p = d.proof;
  if (p?.txSig && p.explorerUrl)
    push({
      id: "execute",
      phase: "Execute",
      actor: "Solana",
      text: p.status === "failed" ? "rejected the transaction" : "confirmed the transaction",
      chips: [{ label: proofLabel(p), kind: "tx", href: p.explorerUrl, mono: true, ...(p.status === "failed" ? { tone: "loss" as const } : {}) }],
      tail: p.filledPct != null ? `filled ${p.filledPct.toFixed(0)}%` : undefined,
      tone: p.status === "failed" ? "fail" : "ok",
      lane: 0,
    });
  else
    push({
      id: "execute",
      phase: "Execute",
      actor: "Agent",
      text: p && p.status !== "paper" && p.status !== "not_sent" ? statusLabel(p.status).toLowerCase() : "Not sent, no transaction",
      chips: [],
      tone: "idle",
      lane: 0,
    });

  // Check back
  for (const cb of d.checkBacks ?? []) {
    const pending = cb.status === "pending";
    const failed = cb.status === "failed" || cb.status === "expired";
    push({
      id: `cb-${cb.horizon}`,
      phase: "Check back",
      actor: "Prior",
      text: pending ? `checks back at ${cb.horizon}` : failed ? `could not check back at ${cb.horizon}` : `checked back at ${cb.horizon}`,
      chips: pending
        ? [{ label: "checking back", kind: "status", tone: "check" }]
        : failed
          ? [{ label: cb.status, kind: "status", tone: "loss" }]
          : cb.result
            ? [{ label: cb.result, kind: "status", tone: cb.tone === "loss" ? "loss" : "win", mono: /^[+−-]/.test(cb.result) }]
            : [],
      tone: pending ? "check" : failed ? "fail" : cb.tone === "loss" ? "fail" : cb.result ? "win" : "ok",
      lane: 0,
      time: time(cb.dueAt),
    });
  }

  // Learn
  const lastTime = out[out.length - 1]?.time ?? t;
  for (const l of d.learned ?? [])
    push({ id: `learn-${l.id}`, phase: "Learn", actor: "Prior", text: l.kind === "rule" ? "made it a rule" : "added it to a playbook", chips: [{ label: l.id, kind: "rule", target: l.id, mono: true }], tone: "win", lane: 0, time: lastTime });
  const a = d.audit.state;
  push({
    id: "audit",
    phase: "Learn",
    actor: "Replay",
    text: a === "passed" ? "at the cutoff matched the original" : a === "failed" ? "at the cutoff saw data from the future" : "has not run for this case",
    chips: a === "failed" ? [{ label: "lookahead found", kind: "status", tone: "loss" }] : [],
    tone: a === "passed" ? "ok" : a === "failed" ? "fail" : "idle",
    lane: 0,
    time: lastTime,
  });
  return out;
}

/** Index of the first and last recall fork rows and the row where they merge (Decide), or null with no forks. */
export function forkSpan(events: ReplayEvent[]): { start: number; merge: number; lanes: number } | null {
  const forks = events.map((e, i) => (e.lane > 0 ? i : -1)).filter((i) => i >= 0);
  if (!forks.length) return null;
  const merge = events.findIndex((e) => e.phase === "Decide");
  return { start: forks[0]!, merge: merge < 0 ? forks[forks.length - 1]! : merge, lanes: Math.max(...events.map((e) => e.lane)) };
}
