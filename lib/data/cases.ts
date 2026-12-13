import { apiTimeMs } from "@/lib/time";
import type { Case, CaseCheckBack, CaseDetail, DecisionInput, MarketAtDecision, MarketFact, SimilarCase, TraceStep, TradeVenue } from "@/lib/types";

/** Sample cases for Launch scout. "Now" is Thu 3 Dec 2026, 11:26 WAT. */
export const CASES: Case[] = [
  { id: "case_2a91c4", coin: "goat", token: "GOAT", subject: "wallet_7xk", strategy: "launch", decision: "Buy", outcome: "Win", pnlUsd: 412, counterfactual: false, sizeUsd: 100, seenAt: "11:02", decidedAt: "2026-12-02T11:02:00+01:00", needsReview: false, state: "settled" },
  { id: "case_4b10e7", coin: "popcat", token: "POPCAT", subject: "wallet_2qd", strategy: "launch", decision: "Skip", outcome: "Dump avoided", pnlUsd: -98, counterfactual: true, sizeUsd: null, seenAt: "10:48", decidedAt: "2026-12-02T10:48:00+01:00", needsReview: false, state: "settled" },
  { id: "case_7d02f1", coin: "fartcoin", token: "FARTCOIN", subject: "wallet_9mb", strategy: "launch", decision: "Buy", outcome: "Loss", pnlUsd: -64, counterfactual: false, sizeUsd: 80, seenAt: "10:31", decidedAt: "2026-12-02T10:31:00+01:00", needsReview: false, state: "settled" },
  { id: "case_8f3a21", coin: "moodeng", token: "MOODENG", subject: "wallet_7xk", strategy: "launch", decision: "Buy", outcome: "Loss", pnlUsd: -18, counterfactual: false, sizeUsd: 50, seenAt: "11:31", decidedAt: "2026-12-02T11:31:04+01:00", needsReview: true, state: "needs_review" },
  { id: "case_b0e1d3", coin: "bome", token: "BOME", subject: "wallet_4hn", strategy: "launch", decision: "Skip", outcome: "Checking back", pnlUsd: null, counterfactual: false, sizeUsd: null, seenAt: "09:55", decidedAt: "2026-12-03T09:55:00+01:00", needsReview: false, state: "checking_back" },
  { id: "case_c58a02", coin: "pnut", token: "PNUT", subject: "wallet_3vc", strategy: "launch", decision: "Buy", outcome: "Win", pnlUsd: 29, counterfactual: false, sizeUsd: 60, seenAt: "09:40", decidedAt: "2026-12-01T09:40:00+01:00", needsReview: false, state: "settled" },
  { id: "case_d91f6e", coin: "mew", token: "MEW", subject: "wallet_8rp", strategy: "launch", decision: "Sized down", outcome: "Loss", pnlUsd: -22, counterfactual: false, sizeUsd: 40, seenAt: "09:12", decidedAt: "2026-12-01T09:12:00+01:00", needsReview: true, state: "needs_review" },
  { id: "case_e3c7b9", coin: "wif", token: "WIF", subject: "wallet_5tz", strategy: "launch", decision: "Skip", outcome: "Runner missed", pnlUsd: 35, counterfactual: true, sizeUsd: null, seenAt: "08:58", decidedAt: "2026-12-01T08:58:00+01:00", needsReview: false, state: "settled" },
  { id: "case_f40a5c", coin: "bonk", token: "BONK", subject: "wallet_1ka", strategy: "launch", decision: "Buy", outcome: "Win", pnlUsd: 8, counterfactual: false, sizeUsd: 30, seenAt: "08:40", decidedAt: "2026-12-01T08:40:00+01:00", needsReview: true, state: "needs_review" },
];

/** Cases that only open from Check-backs and the graph (still checking back, or older than the table). */
export const EXTRA_CASES: Case[] = [
  { id: "case_6c19e0", coin: "goat", token: "GOAT", subject: "wallet_7xk", strategy: "launch", decision: "Buy", outcome: "Checking back", pnlUsd: null, counterfactual: false, sizeUsd: 50, seenAt: "14:38", decidedAt: "Tue 2026-12-01 2:38 PM WAT (UTC+01:00)", needsReview: false, state: "checking_back" },
  { id: "case_7d0a52", coin: "fartcoin", token: "FARTCOIN", subject: "wallet_9mb", strategy: "launch", decision: "Buy", outcome: "Checking back", pnlUsd: null, counterfactual: false, sizeUsd: 80, seenAt: "10:14", decidedAt: "Thu 2026-12-03 10:14 AM WAT (UTC+01:00)", needsReview: false, state: "checking_back" },
];

/** Market facts Prior saw for each case. Everything else is derived from these. */
interface CaseFacts {
  holders: number;
  top10: number;
  poolUsd: number;
  ageMin: number;
  deployer24h: number;
  solDayPct: number;
  venue: TradeVenue;
  /** Subject override of R-14's limit, when one applied. */
  override?: number;
}

const FACTS: Record<string, CaseFacts> = {
  case_8f3a21: { holders: 1204, top10: 31, poolUsd: 84000, ageMin: 14, deployer24h: 1, solDayPct: -0.8, venue: "Jupiter", override: 45 },
  case_2a91c4: { holders: 2310, top10: 22, poolUsd: 112000, ageMin: 11, deployer24h: 1, solDayPct: 0.6, venue: "Jupiter" },
  case_4b10e7: { holders: 640, top10: 27, poolUsd: 51000, ageMin: 7, deployer24h: 4, solDayPct: 0.2, venue: "Pump.fun" },
  case_7d02f1: { holders: 1530, top10: 26, poolUsd: 88000, ageMin: 16, deployer24h: 1, solDayPct: -1.1, venue: "Raydium" },
  case_b0e1d3: { holders: 890, top10: 24, poolUsd: 31000, ageMin: 9, deployer24h: 1, solDayPct: -1.2, venue: "Jupiter" },
  case_c58a02: { holders: 1880, top10: 19, poolUsd: 97000, ageMin: 9, deployer24h: 0, solDayPct: 1.4, venue: "Jupiter" },
  case_d91f6e: { holders: 1120, top10: 28, poolUsd: 66000, ageMin: 13, deployer24h: 1, solDayPct: -2.6, venue: "Meteora" },
  case_e3c7b9: { holders: 2045, top10: 34, poolUsd: 140000, ageMin: 18, deployer24h: 0, solDayPct: 0.9, venue: "Jupiter" },
  case_f40a5c: { holders: 3120, top10: 21, poolUsd: 156000, ageMin: 6, deployer24h: 1, solDayPct: 0.4, venue: "Jupiter" },
  case_6c19e0: { holders: 1460, top10: 22, poolUsd: 74000, ageMin: 12, deployer24h: 1, solDayPct: -0.3, venue: "Jupiter" },
  case_7d0a52: { holders: 1710, top10: 25, poolUsd: 92000, ageMin: 15, deployer24h: 1, solDayPct: -0.1, venue: "Raydium" },
};

/** Seeded facts for cases without hand-written ones (graph evidence). */
function factsFor(c: Case): CaseFacts {
  const known = FACTS[c.id];
  if (known) return known;
  let h = 0;
  for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = (n: number) => ((h = (h * 16807) % 2147483647) % n);
  const skip = c.decision === "Skip";
  const which = r(3);
  return {
    holders: 400 + r(2600),
    top10: skip && which === 0 ? 31 + r(14) : 15 + r(14),
    poolUsd: skip && which === 1 ? 18000 + r(20) * 1000 : 45000 + r(110) * 1000,
    ageMin: 4 + r(17),
    deployer24h: skip && which === 2 ? 3 + r(3) : r(2),
    solDayPct: Math.round((r(50) - 25) / 10 * 10) / 10,
    venue: (["Jupiter", "Jupiter", "Raydium", "Pump.fun", "Meteora"] as TradeVenue[])[r(5)]!,
  };
}

const usdK = (n: number) => `$${Math.round(n / 1000)}k`;

function inputsFor(f: CaseFacts): DecisionInput[] {
  const limit14 = f.override ?? 30;
  const top10Over = f.top10 - limit14;
  return [
    {
      signal: "top10_holders_pct", plain: "Share held by the 10 biggest wallets", value: `${f.top10}%`,
      threshold: f.override ? `> 30% (override ${f.override}%)` : "> 30%",
      margin: f.override && f.top10 > 30 ? `${f.top10 - 30} pt over 30%, ${f.override - f.top10} under override` : top10Over > 0 ? `${top10Over} pt over` : `${-top10Over} pt under`,
      ruleId: "R-14", result: f.top10 > limit14 ? "tripped" : "passed",
    },
    {
      signal: "deployer_launches_24h", plain: "Coins the creator launched in the past day", value: String(f.deployer24h), threshold: "≥ 3",
      margin: f.deployer24h >= 3 ? `${f.deployer24h - 2} over` : `${3 - f.deployer24h} under`, ruleId: "R-09", result: f.deployer24h >= 3 ? "tripped" : "passed",
    },
    {
      signal: "pool_usd", plain: "Money in the trading pool", value: usdK(f.poolUsd), threshold: f.venue === "Jupiter" ? "< $40k on Jupiter" : "Jupiter only",
      margin: f.venue !== "Jupiter" ? "not checked" : f.poolUsd < 40000 ? `${usdK(40000 - f.poolUsd)} short` : `${usdK(f.poolUsd - 40000)} clear`,
      ruleId: "R-11", result: f.venue !== "Jupiter" ? "info" : f.poolUsd < 40000 ? "tripped" : "passed",
    },
    {
      signal: "sol_intraday_return", plain: "SOL's move so far that day", value: `${f.solDayPct > 0 ? "+" : ""}${f.solDayPct}%`.replace("-", "−"), threshold: "< −2%",
      margin: f.solDayPct < -2 ? `${(Math.abs(f.solDayPct) - 2).toFixed(1)} pt below` : `${(f.solDayPct + 2).toFixed(1)} pt above`, ruleId: "R-17", result: f.solDayPct < -2 ? "tripped" : "passed",
    },
    { signal: "age_min", plain: "Minutes since launch", value: `${f.ageMin}m`, threshold: "< 20m to buy", margin: f.ageMin < 20 ? `${20 - f.ageMin}m to spare` : `${f.ageMin - 20}m late`, ruleId: "P-02", result: "info" },
    { signal: "holders", plain: "Wallets holding the coin", value: f.holders.toLocaleString("en-US"), threshold: "< 500 (shadow)", margin: f.holders < 500 ? `${500 - f.holders} short` : `${f.holders - 500} clear`, ruleId: "R-21", result: "info" },
  ];
}

const RULE_PLAIN: Record<string, (f: CaseFacts) => string> = {
  "R-14": (f) => `the 10 biggest wallets held ${f.top10}%, over R-14's 30% limit`,
  "R-09": (f) => `its creator launched ${f.deployer24h} coins in the past day, over R-09's limit of 3`,
  "R-11": (f) => `its pool held only ${usdK(f.poolUsd)}, under R-11's $40k limit for Jupiter`,
  "R-17": (f) => `SOL was down ${Math.abs(f.solDayPct)}% that day, so R-17 halved the size`,
};

function excessFor(c: Case): string {
  const map: Record<string, string> = { case_2a91c4: "+38%", case_4b10e7: "−49%", case_7d02f1: "−79%", case_8f3a21: "−15%", case_c58a02: "+46%", case_d91f6e: "−56%", case_e3c7b9: "+70%", case_f40a5c: "+4%" };
  if (map[c.id]) return map[c.id]!;
  if (c.outcome === "Checking back") return "—";
  const up = c.outcome === "Win" || c.outcome === "Runner missed";
  const n = 6 + (c.id.charCodeAt(6) % 40);
  return `${up ? "+" : "−"}${n}%`;
}

function nearestFor(c: Case, pool: Case[]): SimilarCase[] {
  const same = pool.filter((x) => x.id !== c.id && x.outcome !== "Checking back" && (x.decision === c.decision || (c.decision !== "Skip" && x.decision !== "Skip")));
  const rest = pool.filter((x) => x.id !== c.id && x.outcome !== "Checking back" && !same.includes(x));
  return [...same, ...rest].slice(0, 3).map((x, i) => ({
    caseId: x.id, coin: x.coin, token: x.token, similarity: [0.91, 0.86, 0.82][i]!, decision: x.decision, outcome: x.outcome, excess: excessFor(x),
    settled: `${x.decidedAt.slice(12, 14).replace(/^0/, "")} Dec`,
  }));
}

function traceFor(c: Case, firedId: string | null): TraceStep[] {
  const t = c.seenAt;
  return [
    { at: `${t}:01.204`, step: "prior_check received", ms: 0, detail: `token=$${c.token} side=buy size_usd=${c.sizeUsd ?? 50}` },
    { at: `${t}:01.231`, step: "snapshot.load", ms: 27, detail: "holders, top10, pool, age, deployer from Birdeye + Helius" },
    { at: `${t}:01.262`, step: "memory.recall", ms: 31, detail: "7 rules, 4 playbooks, as_of = decision time" },
    { at: `${t}:01.318`, step: "neighbours.search", ms: 56, detail: "k=4 nearest settled cases by snapshot distance" },
    { at: `${t}:01.329`, step: "rules.apply", ms: 11, detail: firedId ? `${firedId} fired` : "no rule fired" },
    { at: `${t}:01.334`, step: "decision", ms: 5, detail: `${c.decision.toLowerCase()}${firedId ? ` · refuser=rule:${firedId}` : ""}` },
    { at: `${t}:01.341`, step: "check_back.schedule", ms: 7, detail: "horizon=24h benchmark=SOL" },
  ];
}

/** The market the sample case was decided in. Only the facts the sample carries; the rest read as missing. */
function marketFor(decidedAt: string, f: CaseFacts): MarketAtDecision {
  const seenAt = new Date(apiTimeMs(decidedAt)).toISOString();
  const row = (key: string, label: string, unit: string, value: number | null): MarketFact => ({
    key,
    label,
    unit,
    value,
    source: "coingecko_onchain",
    knownAt: value == null ? null : seenAt,
    present: value != null,
  });
  return {
    seenAt,
    facts: [
      row("price_usd", "Price", "usd", null),
      row("liquidity_usd", "Pool liquidity", "usd", f.poolUsd),
      row("volume_usd", "24h volume", "usd", null),
      row("pool_age_min", "Pool age", "minutes", f.ageMin),
      row("buys_24h", "Buys 24h", "count", null),
      row("sells_24h", "Sells 24h", "count", null),
    ],
    regimeTags: f.poolUsd < 50_000 ? ["low_liquidity"] : [],
    regimeDerived: true,
  };
}

/** The full $MOODENG case, the one the console's review flow is built around. */
export const MOODENG_DETAIL: CaseDetail = {
  id: "case_8f3a21",
  title: "Bought $MOODENG on 2 Dec at 11:31 WAT. Down 18% after 24h.",
  why: {
    headline: "Prior said buy because $MOODENG looked like a clean early launch (P-02). R-14 should have said skip.",
    detail: "The 10 biggest wallets held 31%, just over R-14's 30% limit, but a personal override for wallet_7xk raised that limit to 45%. 3 of the last 4 similar trades lost money. It cost $18.",
  },
  inputs: inputsFor(FACTS.case_8f3a21!),
  nearest: [
    { caseId: "case_d91f6e", coin: "mew", token: "MEW", similarity: 0.91, decision: "Sized down", outcome: "Loss", excess: "−56%", settled: "1 Dec" },
    { caseId: "case_7d02f1", coin: "fartcoin", token: "FARTCOIN", similarity: 0.88, decision: "Buy", outcome: "Loss", excess: "−79%", settled: "3 Dec" },
    { caseId: "case_2a91c4", coin: "goat", token: "GOAT", similarity: 0.83, decision: "Buy", outcome: "Win", excess: "+38%", settled: "3 Dec" },
  ],
  audit: { state: "passed", passed: true, line: "Nothing from after 11:31:04 WAT was used. 58 memory objects checked, 0 from the future.", visible: [], excluded: [] },
  market: marketFor("2026-12-02T11:31:04+01:00", FACTS.case_8f3a21!),
  trace: [
    { at: "11:31:01.204", step: "prior_check received", ms: 0, detail: "token=$MOODENG side=buy size_usd=50 subject=wallet_7xk" },
    { at: "11:31:01.231", step: "snapshot.load", ms: 27, detail: "holders=1204 top10=0.31 pool_usd=84000 age_min=14" },
    { at: "11:31:01.262", step: "memory.recall", ms: 31, detail: "7 rules, 4 playbooks, 1 subject override, as_of=11:31:01" },
    { at: "11:31:01.318", step: "neighbours.search", ms: 56, detail: "k=4 → case_d91f6e, case_7d02f1, case_2a91c4, case_c58a02" },
    { at: "11:31:01.329", step: "rules.apply", ms: 11, detail: "R-14 skipped: override wallet_7xk top10 > 0.45 · P-02 matched" },
    { at: "11:31:01.334", step: "decision", ms: 5, detail: "buy size_usd=50 · allower=playbook:P-02" },
    { at: "11:31:01.341", step: "check_back.schedule", ms: 7, detail: "cb_8f3a · horizon=24h benchmark=SOL" },
  ],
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
  decidedAt: "2026-12-02T10:31:01.334Z",
  decision: "Buy",
  token: "MOODENG",
  checkBacks: [
    { horizon: "6h", dueAt: "2026-12-02T16:31:01Z", status: "settled" },
    { horizon: "24h", dueAt: "2026-12-03T10:31:01Z", status: "settled", result: "−18%", tone: "loss" },
  ],
};

/** 6h and 24h check-backs for a sample case: settled with the outcome, or still pending. */
function checkBacksFor(c: Case, decidedMs: number): CaseCheckBack[] {
  const at = (h: number) => new Date(decidedMs + h * 3_600_000).toISOString();
  if (c.outcome === "Checking back")
    return [
      { horizon: "6h", dueAt: at(6), status: "pending" },
      { horizon: "24h", dueAt: at(24), status: "pending" },
    ];
  const good = c.outcome === "Win" || c.outcome === "Dump avoided";
  const word = c.outcome === "Dump avoided" ? "Dump avoided" : c.outcome === "Runner missed" ? "Runner missed" : `${(c.pnlUsd ?? 0) < 0 ? "−" : "+"}$${Math.abs(c.pnlUsd ?? 0)}`;
  return [
    { horizon: "6h", dueAt: at(6), status: "settled" },
    { horizon: "24h", dueAt: at(24), status: "settled", result: word, tone: good ? "win" : "loss" },
  ];
}

/** A shorter detail for any other case, built from its row. */
export function caseDetailFor(c: Case): CaseDetail {
  if (c.id === MOODENG_DETAIL.id) return MOODENG_DETAIL;
  const verb = c.decision === "Buy" ? "Bought" : c.decision === "Sized down" ? "Bought less" : "Skipped";
  const day = c.decidedAt.slice(12, 14).replace(/^0/, "");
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
  const f = factsFor(c);
  const inputs = inputsFor(f);
  const fired = inputs.find((i) => i.result === "tripped" && (c.decision === "Skip" ? i.ruleId !== "R-17" : c.decision === "Sized down" ? i.ruleId === "R-17" : false));
  const firedId = fired?.ruleId ?? null;
  const pool = [...CASES, ...EXTRA_CASES];
  const nearest = nearestFor(c, pool);
  const lost = nearest.filter((n) => n.outcome === "Loss" || n.outcome === "Dump avoided").length;
  const reason = firedId && RULE_PLAIN[firedId] ? RULE_PLAIN[firedId]!(f) : c.decision === "Buy" ? `it matched P-02: a clean launch ${f.ageMin} minutes old with the top 10 at ${f.top10}%` : "no rule objected";
  const verbWord = c.decision === "Skip" ? "skip" : c.decision === "Sized down" ? "buy smaller" : "buy";
  const effect =
    c.outcome === "Checking back" ? "It is still checking back." : c.outcome === "Dump avoided" ? `Skipping saved about $${Math.abs(c.pnlUsd ?? 0)}.` : c.outcome === "Runner missed" ? `Skipping missed about $${c.pnlUsd} of upside.` : c.outcome === "Win" ? `It made $${c.pnlUsd}.` : `It lost $${Math.abs(c.pnlUsd ?? 0)}.`;
  return {
    ...MOODENG_DETAIL,
    id: c.id,
    title: `${verb} $${c.token} on ${day} Dec at ${c.seenAt} WAT. ${result}`,
    why: {
      headline: `Prior said ${verbWord} because ${reason}.`,
      detail: `${lost} of the last ${nearest.length} similar trades lost money or were dumps it avoided. ${effect}`,
    },
    inputs,
    nearest,
    audit: { state: "passed", passed: true, line: `Nothing from after ${c.seenAt} WAT on ${day} Dec was used. ${40 + (c.id.charCodeAt(7) % 30)} memory objects checked, 0 from the future.`, visible: [], excluded: [] },
    market: marketFor(c.decidedAt, f),
    trace: traceFor(c, firedId),
    snapshot: [
      { label: "Holders", value: f.holders.toLocaleString("en-US") },
      { label: "Top-10 share", value: `${f.top10}%` },
      { label: "Pool", value: `${usdK(f.poolUsd)} on ${f.venue}`, venue: f.venue === "Jupiter" ? "jupiter" : undefined },
      { label: "Age", value: `${f.ageMin}m` },
    ],
    recalled: firedId ? [{ id: firedId, text: inputs.find((i) => i.ruleId === firedId)!.plain, result: "Matched" }] : [{ id: "P-02", text: "Clean early launch", result: c.decision === "Buy" ? "Matched" : "Did not fire" }],
    review: c.needsReview
      ? { reason: "The outcome disagrees with what the matched rules expected.", primary: "Mark reviewed", secondary: "Dispute outcome" }
      : undefined,
    replay: {
      ...MOODENG_DETAIL.replay,
      headline: `Replay matched. Saw nothing after ${day} Dec ${c.seenAt} WAT.`,
      command: `prior replay ${c.id} --audit`,
    },
    json: {
      id: c.id, agent: "launch-scout", subject: c.subject, token: `$${c.token}`, venue: f.venue.toLowerCase(), decision: c.decision.toLowerCase().replace(" ", "_"), size_usd: c.sizeUsd, seen_at: c.decidedAt,
      snapshot: { holders: f.holders, top10_share: f.top10 / 100, pool_usd: f.poolUsd, age_min: f.ageMin, deployer_launches_24h: f.deployer24h, sol_intraday: f.solDayPct / 100 },
      refuser: firedId ? `rule:${firedId}` : null, outcome: c.outcome.toLowerCase().replace(" ", "_"), pnl_usd: c.pnlUsd, status: c.state,
    },
    decidedAt: new Date(apiTimeMs(c.decidedAt)).toISOString(),
    decision: c.decision,
    token: c.token,
    checkBacks: checkBacksFor(c, apiTimeMs(c.decidedAt)),
    learned: c.outcome === "Dump avoided" && firedId ? [{ id: firedId, kind: "rule" }] : c.outcome === "Win" && c.decision === "Buy" ? [{ id: "P-02", kind: "playbook" }] : undefined,
  };
}
