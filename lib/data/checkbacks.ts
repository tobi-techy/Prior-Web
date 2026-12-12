import type { CheckBack, CheckBackOutcome } from "@/lib/types";

/** Sample check-backs for Launch scout. "Now" is Thu 3 Dec 2026, 11:26 WAT. */

type Base = Omit<CheckBack, "dev" | "tokenMovePct" | "solMovePct" | "excessPct" | "attempts" | "lastError" | "nextRetryAt" | "source"> & { cutoff: string; evidence: string[] };

const pct = (a: number | null, b: number | null) => (a == null || b == null || a === 0 ? null : Math.round(((b - a) / a) * 1000) / 10);
const label: Record<CheckBackOutcome, string> = { saved: "dump_avoided", missed: "runner_missed", correct_take: "win", bad_take: "loss" };

function cb(b: Base): CheckBack {
  const { cutoff, evidence, ...rest } = b;
  const end = b.price.settle ?? b.price.now ?? b.price.decision;
  const tokenMovePct = pct(b.price.decision, end);
  const solMovePct = pct(b.sol.decision, b.sol.end);
  const excessPct = tokenMovePct != null && solMovePct != null ? Math.round((tokenMovePct - solMovePct) * 10) / 10 : null;
  const decision = b.decision === "Skip" ? "skip" : b.decision === "Buy" ? "buy" : "buy_reduced";
  return {
    ...rest,
    attempts: 1,
    lastError: null,
    nextRetryAt: null,
    source: "coingecko_onchain",
    tokenMovePct,
    solMovePct,
    excessPct,
    dev: {
      asOfCutoff: cutoff,
      evidenceIds: evidence,
      request: {
        agent: "launch-scout",
        subject: b.subject,
        token: `$${b.token}`,
        venue: b.venue.toLowerCase().replace(".", ""),
        side: b.side,
        size_usd: b.sizeUsd,
        as_of: cutoff,
      },
      response: {
        case_id: b.caseId,
        decision,
        size_usd: b.decision === "Skip" ? 0 : b.sizeUsd,
        refuser: b.decidedBy.handle,
        reason: b.decidedBy.plain,
        evidence_ids: evidence,
        check_back: { id: b.id, horizon: b.horizon, due_at: b.dueAt, benchmark: "SOL" },
      },
      settle: b.price.settle
        ? {
            check_back_id: b.id,
            case_id: b.caseId,
            settled_at: b.timeline.checked,
            price_at_decision: b.price.decision,
            price_at_settle: b.price.settle,
            token_return: tokenMovePct != null ? tokenMovePct / 100 : null,
            sol_return: solMovePct != null ? solMovePct / 100 : null,
            excess: excessPct != null ? excessPct / 100 : null,
            label: b.outcome ? label[b.outcome] : null,
            effect_usd: b.effectUsd,
          }
        : null,
    },
  };
}

export const CHECKBACKS: CheckBack[] = [
  cb({
    id: "cb_41a2", coin: "bome", token: "BOME", venue: "Jupiter", side: "buy", decision: "Skip", sizeUsd: 60, caseId: "case_b0e1d3", subject: "wallet_4hn",
    decidedBy: { kind: "rule", handle: "rule:R-11", plain: "its pool held $31k, under R-11's $40k limit for Jupiter" },
    horizon: "24h", progress: 97, due: "in 38m", dueInMin: 38, dueAt: "Thu 3 Dec 12:04 WAT", status: "Checking back",
    price: { decision: 0.00912, now: 0.00788, settle: null }, sol: { decision: 236.4, end: 233.57 },
    outcome: null, effectUsd: 7,
    memory: { kind: "pending", text: "Settles at 12:04 WAT. If $BOME stays this far under SOL, R-11 gets its 28th supporting case.", ruleId: "R-11" },
    timeline: { saw: "2 Dec 12:03:51 WAT", decided: "2 Dec 12:04:02 WAT", executed: null, checked: null },
    cutoff: "2026-12-02T12:04:02+01:00", evidence: ["case_31f0a2", "case_2e7c19", "case_1d40b8"],
  }),
  cb({
    id: "cb_6c19", coin: "goat", token: "GOAT", venue: "Jupiter", side: "buy", decision: "Buy", sizeUsd: 50, caseId: "case_6c19e0", subject: "wallet_7xk",
    decidedBy: { kind: "playbook", handle: "playbook:P-02", plain: "a clean launch, 12 minutes old, with the top 10 holders at 22%" },
    horizon: "7d", progress: 27, due: "in 5d 3h", dueInMin: 7392, dueAt: "Tue 8 Dec 14:38 WAT", status: "Checking back",
    price: { decision: 0.0412, now: 0.0498, settle: null }, sol: { decision: 238.1, end: 233.57 },
    outcome: null, effectUsd: 11,
    memory: { kind: "pending", text: "Settles on 8 Dec. It will be P-02's 59th settled case either way.", ruleId: "P-02" },
    timeline: { saw: "1 Dec 14:37:40 WAT", decided: "1 Dec 14:38:02 WAT", executed: "1 Dec 14:38:09 WAT", checked: null },
    cutoff: "2026-12-01T14:38:02+01:00", evidence: ["case_2a91c4", "case_c58a02", "case_f40a5c"],
  }),
  cb({
    id: "cb_7d02", coin: "fartcoin", token: "FARTCOIN", venue: "Raydium", side: "buy", decision: "Buy", sizeUsd: 80, caseId: "case_7d0a52", subject: "wallet_9mb",
    decidedBy: { kind: "neighbour", handle: "neighbour:case_c58a02", plain: "it closely matched the $PNUT launch on 1 Dec, which beat SOL by 46%" },
    horizon: "1h", progress: 100, due: "Overdue 12m", dueInMin: -12, dueAt: "Thu 3 Dec 11:14 WAT", status: "Overdue",
    price: { decision: 1.214, now: 1.187, settle: null }, sol: { decision: 233.9, end: 233.57 },
    outcome: null, effectUsd: -2,
    memory: { kind: "pending", text: "Waiting on a fresh price. Prior retries Birdeye every 2 minutes, then falls back to Jupiter's quote." },
    timeline: { saw: "3 Dec 10:13:48 WAT", decided: "3 Dec 10:14:01 WAT", executed: "3 Dec 10:14:06 WAT", checked: null },
    cutoff: "2026-12-03T10:14:01+01:00", evidence: ["case_c58a02"],
  }),
  cb({
    id: "cb_4b10", coin: "popcat", token: "POPCAT", venue: "Pump.fun", side: "buy", decision: "Skip", sizeUsd: 200, caseId: "case_4b10e7", subject: "wallet_2qd",
    decidedBy: { kind: "rule", handle: "rule:R-09", plain: "its creator had launched 4 coins in the past day, over R-09's limit of 3" },
    horizon: "24h", progress: 100, due: "3 Dec 10:48", dueInMin: -38, dueAt: "Thu 3 Dec 10:48 WAT", status: "Settled",
    price: { decision: 0.00351, now: 0.00179, settle: 0.0018 }, sol: { decision: 232.6, end: 233.53 },
    outcome: "saved", effectUsd: 98,
    memory: { kind: "confirmed", text: "R-09 confirmed: its 33rd supporting case. Its evidence is now strong.", ruleId: "R-09" },
    timeline: { saw: "2 Dec 10:47:52 WAT", decided: "2 Dec 10:48:04 WAT", executed: null, checked: "3 Dec 10:48:04 WAT" },
    cutoff: "2026-12-02T10:48:04+01:00", evidence: ["case_0f2d11", "case_19b7e4", "case_22c0a9", "case_3a8f50"],
  }),
  cb({
    id: "cb_7d0f", coin: "fartcoin", token: "FARTCOIN", venue: "Raydium", side: "buy", decision: "Buy", sizeUsd: 80, caseId: "case_7d02f1", subject: "wallet_9mb",
    decidedBy: { kind: "screen", handle: "screen:liquidity_ok", plain: "it passed the liquidity screen with an $88k pool and no rule objected" },
    horizon: "24h", progress: 100, due: "3 Dec 10:31", dueInMin: -55, dueAt: "Thu 3 Dec 10:31 WAT", status: "Settled",
    price: { decision: 0.982, now: 0.201, settle: 0.196 }, sol: { decision: 235.0, end: 232.65 },
    outcome: "bad_take", effectUsd: -64,
    memory: { kind: "proposed", text: "New rule R-22 proposed from this loss and 8 like it: sell at −15% unless volume is rising. Waiting for your review.", ruleId: "R-22" },
    timeline: { saw: "2 Dec 10:30:41 WAT", decided: "2 Dec 10:31:00 WAT", executed: "2 Dec 10:31:07 WAT", checked: "3 Dec 10:31:00 WAT" },
    cutoff: "2026-12-02T10:31:00+01:00", evidence: [],
  }),
  cb({
    id: "cb_2a91", coin: "pnut", token: "PNUT", venue: "Jupiter", side: "buy", decision: "Buy", sizeUsd: 60, caseId: "case_c58a02", subject: "wallet_3vc",
    decidedBy: { kind: "playbook", handle: "playbook:P-02", plain: "a clean launch, 9 minutes old, with 1,880 holders and the top 10 at 19%" },
    horizon: "24h", progress: 100, due: "2 Dec 09:40", dueInMin: -1546, dueAt: "Wed 2 Dec 09:40 WAT", status: "Settled",
    price: { decision: 0.218, now: 0.341, settle: 0.3233 }, sol: { decision: 229.4, end: 234.22 },
    outcome: "correct_take", effectUsd: 29,
    memory: { kind: "confirmed", text: "P-02 confirmed: its 58th settled case and the 36th to beat SOL.", ruleId: "P-02" },
    timeline: { saw: "1 Dec 09:39:50 WAT", decided: "1 Dec 09:40:03 WAT", executed: "1 Dec 09:40:11 WAT", checked: "2 Dec 09:40:03 WAT" },
    cutoff: "2026-12-01T09:40:03+01:00", evidence: ["case_2a91c4", "case_f40a5c"],
  }),
  cb({
    id: "cb_e3c7", coin: "wif", token: "WIF", venue: "Jupiter", side: "buy", decision: "Skip", sizeUsd: 50, caseId: "case_e3c7b9", subject: "wallet_5tz",
    decidedBy: { kind: "rule", handle: "rule:R-14", plain: "the top 10 holders owned 34%, over R-14's 30% limit" },
    horizon: "24h", progress: 100, due: "2 Dec 08:58", dueInMin: -1588, dueAt: "Wed 2 Dec 08:58 WAT", status: "Settled",
    price: { decision: 1.92, now: 3.18, settle: 3.31 }, sol: { decision: 229.0, end: 234.5 },
    outcome: "missed", effectUsd: -35,
    memory: { kind: "counted", text: "Counted against R-14: its 3rd missed runner this week. Not enough to loosen it, since it avoided 21 dumps in the same week.", ruleId: "R-14" },
    timeline: { saw: "1 Dec 08:57:44 WAT", decided: "1 Dec 08:58:00 WAT", executed: null, checked: "2 Dec 08:58:00 WAT" },
    cutoff: "2026-12-01T08:58:00+01:00", evidence: ["case_7b2e90", "case_6d41c3", "case_5a90f2"],
  }),
  cb({
    id: "cb_d91f", coin: "mew", token: "MEW", venue: "Meteora", side: "buy", decision: "Sized down", sizeUsd: 40, caseId: "case_d91f6e", subject: "wallet_8rp",
    decidedBy: { kind: "rule", handle: "rule:R-17", plain: "SOL was down 2.6% that day, so R-17 halved the buy from $80 to $40" },
    horizon: "6h", progress: 100, due: "1 Dec 15:12", dueInMin: -4094, dueAt: "Tue 1 Dec 15:12 WAT", status: "Settled",
    price: { decision: 0.00612, now: 0.00241, settle: 0.00275 }, sol: { decision: 231.0, end: 232.15 },
    outcome: "bad_take", effectUsd: -22,
    memory: { kind: "paused", text: "Counted against R-17. Its 30-day result fell below zero, so the kill switch paused it on 2 Dec.", ruleId: "R-17" },
    timeline: { saw: "1 Dec 09:11:49 WAT", decided: "1 Dec 09:12:02 WAT", executed: "1 Dec 09:12:10 WAT", checked: "1 Dec 15:12:02 WAT" },
    cutoff: "2026-12-01T09:12:02+01:00", evidence: ["case_44a1c0", "case_51e9d7"],
  }),
];

export const OUTCOME_PLAIN: Record<CheckBackOutcome, string> = {
  saved: "Saved",
  missed: "Missed",
  correct_take: "Correct take",
  bad_take: "Bad take",
};

/** One-line meaning of each outcome, for the legend and tooltips. */
export const OUTCOME_HELP: Record<CheckBackOutcome, string> = {
  saved: "Prior skipped it and the coin did worse than SOL.",
  missed: "Prior skipped it and the coin beat SOL.",
  correct_take: "Prior traded it and the coin beat SOL.",
  bad_take: "Prior traded it and the coin did worse than SOL.",
};
