import type { Case, CaseDetail } from "@/lib/types";

/** Sample cases for Launch scout. "Now" is Thu 3 Dec 2026, 11:26 WAT. */
export const CASES: Case[] = [
  { id: "case_2a91c4", coin: "goat", token: "GOAT", subject: "wallet_7xk", strategy: "launch", decision: "Buy", outcome: "Win", pnlUsd: 412, counterfactual: false, sizeUsd: 100, seenAt: "11:02", decidedAt: "2026-12-02T11:02:00+01:00", needsReview: false, state: "settled" },
  { id: "case_4b10e7", coin: "popcat", token: "POPCAT", subject: "wallet_2qd", strategy: "launch", decision: "Skip", outcome: "Dump avoided", pnlUsd: -96, counterfactual: true, sizeUsd: null, seenAt: "10:48", decidedAt: "2026-12-02T10:48:00+01:00", needsReview: false, state: "settled" },
  { id: "case_7d02f1", coin: "fartcoin", token: "FARTCOIN", subject: "wallet_9mb", strategy: "launch", decision: "Buy", outcome: "Loss", pnlUsd: -64, counterfactual: false, sizeUsd: 80, seenAt: "10:31", decidedAt: "2026-12-02T10:31:00+01:00", needsReview: false, state: "settled" },
  { id: "case_8f3a21", coin: "moodeng", token: "MOODENG", subject: "wallet_7xk", strategy: "launch", decision: "Buy", outcome: "Loss", pnlUsd: -18, counterfactual: false, sizeUsd: 50, seenAt: "11:31", decidedAt: "2026-12-02T11:31:04+01:00", needsReview: true, state: "needs_review" },
  { id: "case_b0e1d3", coin: "bome", token: "BOME", subject: "wallet_4hn", strategy: "launch", decision: "Skip", outcome: "Checking back", pnlUsd: null, counterfactual: false, sizeUsd: null, seenAt: "09:55", decidedAt: "2026-12-03T09:55:00+01:00", needsReview: false, state: "checking_back" },
  { id: "case_c58a02", coin: "pnut", token: "PNUT", subject: "wallet_3vc", strategy: "launch", decision: "Buy", outcome: "Win", pnlUsd: 121, counterfactual: false, sizeUsd: 60, seenAt: "09:40", decidedAt: "2026-12-01T09:40:00+01:00", needsReview: false, state: "settled" },
  { id: "case_d91f6e", coin: "mew", token: "MEW", subject: "wallet_8rp", strategy: "launch", decision: "Buy", outcome: "Loss", pnlUsd: -22, counterfactual: false, sizeUsd: 40, seenAt: "09:12", decidedAt: "2026-12-01T09:12:00+01:00", needsReview: true, state: "needs_review" },
  { id: "case_e3c7b9", coin: "wif", token: "WIF", subject: "wallet_5tz", strategy: "launch", decision: "Skip", outcome: "Runner missed", pnlUsd: 35, counterfactual: true, sizeUsd: null, seenAt: "08:58", decidedAt: "2026-12-01T08:58:00+01:00", needsReview: false, state: "settled" },
  { id: "case_f40a5c", coin: "bonk", token: "BONK", subject: "wallet_1ka", strategy: "launch", decision: "Buy", outcome: "Win", pnlUsd: 8, counterfactual: false, sizeUsd: 30, seenAt: "08:40", decidedAt: "2026-12-01T08:40:00+01:00", needsReview: true, state: "needs_review" },
];

/** The full $MOODENG case, the one the console's review flow is built around. */
export const MOODENG_DETAIL: CaseDetail = {
  id: "case_8f3a21",
  title: "Bought $MOODENG on 2 Dec at 11:31 WAT. Down 18% after 24h.",
  snapshot: [
    { label: "Holders", value: "1,204" },
    { label: "Top-10 share", value: "31%" },
    { label: "Pool", value: "$84k on Jupiter", venue: "jupiter" },
    { label: "Age", value: "14m" },
  ],
  recalled: [
    { id: "P-02", text: "Clean early launch", result: "Matched" },
    { id: "R-14", text: "Skip if top-10 > 30%", result: "Did not fire" },
  ],
  similarCases: 3,
  outcome: [
    { label: "$MOODENG 24h", value: "−18%", tone: "down" },
    { label: "SOL 24h", value: "−3%" },
    { label: "Decision edge", value: "−15%", tone: "down" },
    { label: "Execution cost", value: "1.1%" },
  ],
  review: {
    reason: "R-14 should have skipped this. The subject override at 45% is looser than the agent rule.",
    primary: "Retire the wallet_7xk override",
    secondary: "Keep override",
  },
  replay: {
    headline: "Replay matched. Saw nothing after 2 Dec 11:31:04 WAT.",
    cutoffPct: 55,
    ticks: [
      { at: 6, label: "R-14 v3 · 1 Dec 09:12" },
      { at: 55, label: "decided 11:31" },
      { at: 66, label: "6h" },
      { at: 99, label: "24h settle" },
    ],
    facts: [
      { label: "Objects touched", value: "58" },
      { label: "max_known_at", value: "1 Dec 10:00:00 WAT", note: "≤ cutoff" },
      { label: "Violations", value: "0" },
      { label: "Excluded as future", value: "3 outcomes · 1 rule version · 212 cases" },
      { label: "Model", value: "claude-sonnet-4.5@2026-10" },
      { label: "Seed", value: "42" },
      { label: "Prompt hash", value: "9f2c…41ab" },
    ],
    command: "prior replay case_8f3a21 --audit",
  },
  json: {
    id: "case_8f3a21",
    agent: "launch-scout",
    subject: "wallet_7xk",
    token: "$MOODENG",
    venue: "jupiter",
    decision: "buy",
    size_usd: 50,
    seen_at: "Wed 2026-12-02 11:31 AM WAT (UTC+01:00)",
    snapshot: { holders: 1204, top10_share: 0.31, pool_usd: 84000, age_min: 14 },
    recall: { matched: ["P-02"], not_fired: ["R-14"], similar_cases: 3 },
    outcome: { result: "loss", return_24h: -0.18, sol_24h: -0.03, edge: -0.15, execution_cost: 0.011, pnl_usd: -18 },
    status: "needs_review",
    review_reason: "contradicts R-14 via subject override",
  },
};

/** A shorter detail for any other case, built from its row. */
export function caseDetailFor(c: Case): CaseDetail {
  if (c.id === MOODENG_DETAIL.id) return MOODENG_DETAIL;
  const verb = c.decision === "Buy" ? "Bought" : "Skipped";
  const day = c.decidedAt.slice(8, 10).replace(/^0/, "");
  const result =
    c.outcome === "Checking back"
      ? "Still checking back."
      : c.outcome === "Win"
        ? `Up $${c.pnlUsd} after 24h.`
        : c.outcome === "Loss"
          ? `Down $${Math.abs(c.pnlUsd ?? 0)} after 24h.`
          : c.outcome === "Dump avoided"
            ? `Avoided a $${Math.abs(c.pnlUsd ?? 0)} loss.`
            : `Missed $${c.pnlUsd} of upside.`;
  return {
    ...MOODENG_DETAIL,
    id: c.id,
    title: `${verb} $${c.token} on ${day} Dec at ${c.seenAt} WAT. ${result}`,
    review: c.needsReview
      ? { reason: "The outcome disagrees with what the matched rules expected.", primary: "Mark reviewed", secondary: "Dispute outcome" }
      : undefined,
    replay: {
      ...MOODENG_DETAIL.replay,
      headline: `Replay matched. Saw nothing after ${day} Dec ${c.seenAt} WAT.`,
      command: `prior replay ${c.id} --audit`,
    },
    json: { id: c.id, agent: "launch-scout", subject: c.subject, token: `$${c.token}`, decision: c.decision.toLowerCase(), size_usd: c.sizeUsd, outcome: c.outcome.toLowerCase(), pnl_usd: c.pnlUsd, status: c.state },
  };
}
