import type { Rule } from "@/lib/types";

const v = (version: string, text: string, knownAt: string, promotedBy: string, current = false) => ({ version, text, knownAt, promotedBy, current });

export const RULES: Rule[] = [
  {
    id: "R-21", kind: "rule", sentence: "Skips launches with fewer than 500 holders after 10 minutes", scope: "Network", status: "proposed",
    fires7d: [1, 2, 2, 1, 2, 2, 2], firesTotal: 12, n: 12, ci: [0.02, 0.47], savedUsd: null,
    condition: 'holders < 500 AND age_min >= 10', effect: "skip", why: "Proposed by consolidation run cr_0419 from 12 settled cases since 26 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 0, excess30d: 0,
    versions: [v("v1", "Skip if holders < 500 after 10m", "2 Dec 06:00:12 WAT", "cr_0419", true)],
  },
  {
    id: "R-22", kind: "rule", sentence: "Exits at −15% unless volume is rising", scope: "Personal", status: "proposed",
    fires7d: [1, 1, 2, 1, 1, 2, 1], firesTotal: 9, n: 9, ci: [-0.08, 0.41], savedUsd: null,
    condition: "position_return <= -0.15 AND volume_1h_change <= 0", effect: "exit", why: "Proposed by consolidation run cr_0419 from 9 settled cases since 27 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 0, excess30d: 0,
    versions: [v("v1", "Exit at −15% unless volume rising", "2 Dec 06:00:12 WAT", "cr_0419", true)],
  },
  {
    id: "R-14", kind: "rule", sentence: "Skips launches where the top 10 holders own more than 30%", scope: "Personal", status: "active",
    fires7d: [7, 9, 8, 10, 9, 11, 9], firesTotal: 63, n: 41, ci: [0.18, 0.44], savedUsd: 412,
    condition: 'top10_holders_pct > 30 AND venue = "jupiter_launch"', effect: "skip",
    why: "Learned from 41 settled cases since 21 Nov. 34 lost more than SOL over 24h.",
    missedUsd: 35, dumpsAvoided: 21, runnersMissed: 3, hitRate: 87, excess30d: 2.4,
    versions: [
      v("v3", "Skip if top-10 > 30%", "1 Dec 09:12:40 WAT", "cr_0412", true),
      v("v2", "Skip if top-10 > 45%", "29 Nov 14:03:11 WAT", "tobi@"),
      v("v1", "Skip if top-10 > 60%", "21 Nov 08:47:02 WAT", "cr_0388"),
    ],
  },
  {
    id: "P-02", kind: "playbook", sentence: "Buys small on clean launches under 20 minutes old", scope: "Personal", status: "active",
    fires7d: [5, 6, 4, 7, 6, 7, 6], firesTotal: 41, n: 58, ci: [0.09, 0.31], savedUsd: 296,
    condition: "age_min < 20 AND top10_holders_pct < 35 AND deployer_launches_24h < 2", effect: "buy size_usd=50",
    why: "Promoted from 58 settled cases since 18 Nov. 36 beat SOL over 24h.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 62, excess30d: 1.9,
    versions: [v("v2", "Buy $50 under 20m age", "28 Nov 10:20:05 WAT", "cr_0401", true), v("v1", "Buy $100 under 30m age", "18 Nov 09:00:00 WAT", "cr_0371")],
  },
  {
    id: "R-09", kind: "rule", sentence: "Skips tokens whose deployer launched 3 or more tokens in 24h", scope: "Network", status: "active",
    fires7d: [3, 4, 5, 3, 4, 5, 4], firesTotal: 28, n: 33, ci: [0.12, 0.4], savedUsd: 218,
    condition: "deployer_launches_24h >= 3", effect: "skip", why: "Learned from 33 settled cases across the network since 15 Nov.",
    missedUsd: 0, dumpsAvoided: 14, runnersMissed: 1, hitRate: 82, excess30d: 2.1,
    versions: [v("v1", "Skip if deployer launched 3+ tokens in 24h", "15 Nov 12:00:00 WAT", "cr_0352", true)],
  },
  {
    id: "R-11", kind: "rule", sentence: "Skips Jupiter pools under $40k", scope: "Personal", status: "active",
    fires7d: [2, 3, 3, 2, 3, 3, 3], firesTotal: 19, n: 27, ci: [0.05, 0.33], savedUsd: 134,
    condition: 'pool_usd < 40000 AND venue = "jupiter"', effect: "skip", why: "Learned from 27 settled cases since 19 Nov.",
    missedUsd: 0, dumpsAvoided: 9, runnersMissed: 2, hitRate: 76, excess30d: 1.2,
    versions: [v("v1", "Skip if pool < $40k on Jupiter", "19 Nov 16:40:00 WAT", "cr_0366", true)],
  },
  {
    id: "R-17", kind: "rule", sentence: "Halves size when SOL is down more than 2% intraday", scope: "Personal", status: "paused",
    fires7d: [1, 1, 0, 1, 1, 1, 1], firesTotal: 6, n: 19, ci: [-0.04, 0.29], savedUsd: null,
    condition: "sol_intraday_return < -0.02", effect: "size x0.5", why: "Learned from 19 settled cases since 22 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 47, excess30d: -0.6,
    pausedNote: "Auto-paused 2 Dec 18:00 WAT: 30-day excess turned negative (−0.6%).",
    versions: [v("v1", "Halve size when SOL is down > 2% intraday", "22 Nov 11:00:00 WAT", "cr_0380", true)],
  },
];

export const PLAYBOOK_COUNT = 4;
export const RULE_COUNT = 12;

/** Evidence behind R-14: the settled cases that support it, and the runners it skipped. */
export const R14_EVIDENCE = {
  support: [
    { coin: "moodeng", token: "MOODENG", decision: "Buy", outcome: "Loss", tone: "loss", excess: "−15%", settled: "3 Dec", caseId: "case_8f3a21", note: "R-14 did not fire" },
    { coin: "popcat", token: "POPCAT", decision: "Skip", outcome: "Dump avoided", tone: "win", excess: "−41%", settled: "2 Dec", caseId: "case_7b2e90" },
    { coin: "fartcoin", token: "FARTCOIN", decision: "Skip", outcome: "Dump avoided", tone: "win", excess: "−28%", settled: "1 Dec", caseId: "case_6d41c3" },
    { coin: "bonk", token: "BONK", decision: "Skip", outcome: "Dump avoided", tone: "win", excess: "−19%", settled: "30 Nov", caseId: "case_5a90f2" },
    { coin: "mew", token: "MEW", decision: "Skip", outcome: "Dump avoided", tone: "win", excess: "−33%", settled: "29 Nov", caseId: "case_4e17b8" },
    { coin: "goat", token: "GOAT", decision: "Skip", outcome: "Dump avoided", tone: "win", excess: "−22%", settled: "27 Nov", caseId: "case_3c82d5" },
  ],
  counter: [
    { coin: "wif", token: "WIF", decision: "Skip", outcome: "Runner missed", tone: "miss", excess: "+62%", settled: "1 Dec" },
    { coin: "pnut", token: "PNUT", decision: "Skip", outcome: "Runner missed", tone: "miss", excess: "+24%", settled: "28 Nov" },
    { coin: "bome", token: "BOME", decision: "Skip", outcome: "Runner missed", tone: "miss", excess: "+18%", settled: "26 Nov" },
  ],
} as const;
