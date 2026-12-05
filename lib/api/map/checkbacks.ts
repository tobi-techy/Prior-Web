import type { ApiCase, ApiCheckBack } from "../schemas";
import type { RuleIndex } from "./rules";
import { coinKey, decisionOf, round2, settledOutcome } from "./common";
import { minutesUntil, relative, watLong } from "@/lib/time";
import type { CheckBack, CheckBackOutcome } from "@/lib/types";

const PRIMARY: Record<ApiCase["kind"], string> = { spot: "24h", perp: "close", prediction: "resolution" };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const move = (from: number | null, to: number | null) => (from && to != null ? ((to - from) / from) * 100 : null);

/**
 * The check-back that decides a case: the horizon its outcome settled at, else its primary horizon,
 * else the soonest one still open.
 */
export function decidingCheckBack(c: ApiCase): ApiCheckBack | null {
  const settledBy = settledOutcome(c)?.settled_by?.replace("checkback:", "");
  return (
    c.check_backs.find((cb) => cb.horizon === settledBy) ??
    c.check_backs.find((cb) => cb.horizon === PRIMARY[c.kind]) ??
    [...c.check_backs].sort((a, b) => (a.due_at < b.due_at ? -1 : 1))[0] ??
    null
  );
}

/**
 * One Check-backs row per case, read from the check-backs embedded in GET /v1/cases.
 * Moves and the dollar effect are arithmetic on the API's own prices and size; nothing is estimated.
 */
export function mapCheckBack(c: ApiCase, rules: RuleIndex, now: number = Date.now()): CheckBack | null {
  const cb = decidingCheckBack(c);
  if (!cb) return null;
  const decision = decisionOf(c.action);
  const settled = cb.status === "settled";
  const due = minutesUntil(cb.due_at, now);
  const start = Date.parse(c.decided_at);
  const span = Date.parse(cb.due_at) - start;
  const progress = settled ? 100 : span > 0 ? Math.max(0, Math.min(100, Math.round(((now - start) / span) * 100))) : 0;

  const priceAt = num(c.snapshot.facts.price_usd);
  const solAt = num(c.snapshot.facts.sol_price_usd);
  const read = cb.price_usd;
  const tokenMove = move(priceAt, read);
  const solMove = move(solAt, cb.sol_price_usd);
  const excess = tokenMove != null && solMove != null ? tokenMove - solMove : null;
  const size = c.size?.quote_amount ?? null;
  const skip = decision === "Skip";
  const outcome: CheckBackOutcome | null = settled && excess != null ? (skip ? (excess < 0 ? "saved" : "missed") : excess >= 0 ? "correct_take" : "bad_take") : null;
  const effect = size != null && excess != null ? round2(((skip ? -excess : excess) / 100) * size) : 0;

  const matched = (c.recalled?.retrieved ?? []).filter((r) => r.type === "rule" && r.matched);
  const rule = matched[0] ? rules.byVersion.get(matched[0].id) : undefined;

  return {
    id: cb.id,
    coin: coinKey(c.instrument.symbol),
    token: c.instrument.symbol.replace(/^\$/, ""),
    venue: c.instrument.venue ?? c.instrument.chain,
    side: c.action === "sell" ? "sell" : "buy",
    decision,
    sizeUsd: size,
    caseId: c.id,
    decidedBy: rule
      ? { kind: "rule", handle: `rule:${rule.handle}`, plain: `${rule.handle} matched: ${rule.text}` }
      : { kind: "agent", handle: "agent:own", plain: "no recalled rule matched, so the agent's own reasoning decided" },
    horizon: cb.horizon,
    progress,
    due: settled ? `settled ${relative(cb.known_at, now)}` : due < 0 ? `Overdue ${relative(cb.due_at, now).replace(" ago", "")}` : relative(cb.due_at, now),
    dueInMin: due,
    dueAt: watLong(cb.due_at),
    subject: c.subject_id ?? "",
    status: settled ? "Settled" : due < 0 || cb.status === "failed" ? "Overdue" : "Checking back",
    price: { decision: priceAt ?? 0, now: read, settle: settled ? read : null },
    sol: { decision: solAt ?? 0, end: cb.sol_price_usd ?? solAt ?? 0 },
    tokenMovePct: tokenMove ?? 0,
    solMovePct: solMove ?? 0,
    excessPct: excess ?? 0,
    outcome,
    effectUsd: effect,
    memory: settled
      ? { kind: "counted", text: "Settled. This case now counts as evidence for the next distillation pass." }
      : { kind: "pending", text: cb.error ? `Last read failed: ${cb.error}. The worker retries on its own.` : "Waiting for the horizon to end." },
    timeline: {
      saw: watLong(c.snapshot.seen_at),
      decided: watLong(c.decided_at),
      executed: c.execution && c.execution.status !== "not_sent" ? c.execution.status : null,
      checked: settled ? watLong(cb.known_at) : null,
    },
    dev: {
      asOfCutoff: c.recalled?.cutoff ?? c.decided_at,
      evidenceIds: (c.recalled?.retrieved ?? []).map((r) => r.id),
      request: { snapshot: c.snapshot },
      response: c.recalled ?? {},
      settle: settled ? (cb as unknown as Record<string, unknown>) : null,
    },
  };
}

export function mapCheckBacks(cases: ApiCase[], rules: RuleIndex, now: number = Date.now()): CheckBack[] {
  const out: CheckBack[] = [];
  for (const c of cases) {
    const row = mapCheckBack(c, rules, now);
    if (row) out.push(row);
  }
  return out;
}
