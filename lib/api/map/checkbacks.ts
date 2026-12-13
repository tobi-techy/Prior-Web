import { CheckBackJoinedPageSchema, type ApiCheckBackJoined } from "../schemas";
import { coinKey, decisionOf } from "./common";
import { minutesUntil, relative, watLong } from "@/lib/time";
import type { CheckBack } from "@/lib/types";

/** Parses one page of GET /v1/checkbacks?view=joined: every visible check-back, joined to its case. */
export const parseCheckBackJoinedPage = (json: unknown) => CheckBackJoinedPageSchema.parse(json);

/**
 * One Check-backs row from a joined check-back. The API owns the prices, the moves, the excess
 * return over its benchmark and the dollar effect; this only formats them.
 */
export function mapCheckBackJoined(cb: ApiCheckBackJoined, now: number = Date.now()): CheckBack {
  const settled = cb.status === "settled";
  const failed = cb.status === "failed";
  const expired = cb.status === "expired";
  const due = minutesUntil(cb.due_at, now);
  const start = Date.parse(cb.case.decided_at);
  const span = Date.parse(cb.due_at) - start;
  const progress = settled || expired ? 100 : span > 0 ? Math.max(0, Math.min(100, Math.round(((now - start) / span) * 100))) : 0;

  return {
    id: cb.id,
    coin: coinKey(cb.case.instrument.symbol),
    token: cb.case.instrument.symbol.replace(/^\$/, ""),
    venue: cb.case.instrument.venue ?? cb.case.instrument.chain,
    side: cb.case.action === "sell" ? "sell" : "buy",
    decision: decisionOf(cb.case.action),
    sizeUsd: cb.case.size_usd,
    caseId: cb.case_id,
    decidedBy:
      cb.decided_by.kind === "rule"
        ? { kind: "rule", handle: `rule:${cb.decided_by.handle}`, plain: `${cb.decided_by.handle} matched, so the rule decided this case` }
        : { kind: "agent", handle: "agent:own", plain: "no recalled rule matched, so the agent's own reasoning decided" },
    horizon: cb.horizon,
    progress,
    due: settled ? `settled ${relative(cb.known_at, now)}` : failed ? `check failed ${relative(cb.known_at, now)}` : expired ? `window closed ${relative(cb.known_at, now)}` : due < 0 ? `Overdue ${relative(cb.due_at, now).replace(" ago", "")}` : relative(cb.due_at, now),
    dueInMin: due,
    dueAt: watLong(cb.due_at),
    subject: cb.case.subject_id ?? "",
    status: settled ? "Settled" : failed ? "Failed" : expired ? "Expired" : due < 0 ? "Overdue" : "Checking back",
    attempts: cb.attempts,
    lastError: cb.error ?? null,
    nextRetryAt: cb.next_retry_at ?? null,
    source: cb.source ?? null,
    price: { decision: cb.price.at_decision, now: cb.price.at_check, settle: settled ? cb.price.at_check : null },
    sol: { decision: cb.sol.at_decision, end: cb.sol.at_check },
    tokenMovePct: cb.token_move_pct,
    solMovePct: cb.sol_move_pct,
    excessPct: cb.excess_pct,
    outcome: cb.outcome,
    effectUsd: cb.effect_usd,
    memory: settled
      ? { kind: "counted", text: "Settled. This case now counts as evidence for the next distillation pass." }
      : failed
        ? { kind: "pending", text: cb.error ? `Last read failed: ${cb.error}. The worker retries on its own.` : "The last read failed. The worker retries on its own." }
        : expired
          ? { kind: "pending", text: "The horizon closed before the worker could read a price, so this check-back expired and counts for neither side." }
          : { kind: "pending", text: "Waiting for the horizon to end." },
    timeline: {
      saw: watLong(cb.case.seen_at),
      decided: watLong(cb.case.decided_at),
      executed: cb.case.execution_status !== "not_sent" ? cb.case.execution_status : null,
      checked: settled || failed ? watLong(cb.known_at) : null,
    },
    dev: { asOfCutoff: null, evidenceIds: [], request: null, response: null, settle: settled ? (cb as unknown as Record<string, unknown>) : null },
  };
}

export const mapCheckBacksJoined = (rows: ApiCheckBackJoined[], now: number = Date.now()): CheckBack[] => rows.map((r) => mapCheckBackJoined(r, now));
