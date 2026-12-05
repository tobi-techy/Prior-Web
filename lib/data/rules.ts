import type { Rule, RuleVersion } from "@/lib/types";

const v = (version: string, text: string, knownAt: string, promotedBy: string, current = false, extra: Partial<RuleVersion> = {}): RuleVersion => ({ version, text, knownAt, promotedBy, current, ...extra });

export const RULES: Rule[] = [
  {
    id: "R-21", kind: "rule", sentence: "Skips launches with fewer than 500 holders after 10 minutes", scope: "Network", status: "proposed",
    fires7d: [1, 2, 2, 1, 2, 2, 2], firesTotal: 12, n: 12, ci: [0.02, 0.47], savedUsd: null,
    condition: 'holders < 500 AND age_min >= 10', effect: "skip", why: "Proposed by consolidation run cr_0419 from 12 settled cases since 26 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 0, excess30d: 0,
    plain: "Would skip coins that still have fewer than 500 holders after 10 minutes. In shadow it would have skipped 12 coins; 9 of them fell further than SOL.",
    fdr: 0.19, holdout: null, hub: "Holders", createdDay: 11.25,
    versions: [v("v1", "Skip if holders < 500 after 10m", "2 Dec 06:00:12 WAT", "cr_0419", true, { kind: "created", change: "Proposed: skip when holders < 500 at 10 minutes.", reason: "12 settled launches since 26 Nov had under 500 holders at 10 minutes; 9 trailed SOL by more than 10%." })],
  },
  {
    id: "R-22", kind: "rule", sentence: "Exits at −15% unless volume is rising", scope: "Personal", status: "proposed",
    fires7d: [1, 1, 2, 1, 1, 2, 1], firesTotal: 9, n: 9, ci: [-0.08, 0.41], savedUsd: null,
    condition: "position_return <= -0.15 AND volume_1h_change <= 0", effect: "exit", why: "Proposed by consolidation run cr_0419 from 9 settled cases since 27 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 0, excess30d: 0,
    plain: "Would sell a position once it is down 15%, unless trading volume is still climbing. It came from the $FARTCOIN loss on 2 Dec and 8 like it.",
    fdr: 0.27, holdout: null, hub: "Age + volume", createdDay: 11.25,
    versions: [v("v1", "Exit at −15% unless volume rising", "2 Dec 06:00:12 WAT", "cr_0419", true, { kind: "created", change: "Proposed: exit at −15% when 1h volume is flat or falling.", reason: "9 positions that fell 15% with falling volume went on to lose a further 31% on average." })],
  },
  {
    id: "R-14", kind: "rule", sentence: "Skips launches where the top 10 holders own more than 30%", scope: "Personal", status: "active",
    fires7d: [7, 9, 8, 10, 9, 11, 9], firesTotal: 63, n: 41, ci: [0.18, 0.44], savedUsd: 412,
    condition: 'top10_holders_pct > 30 AND venue = "jupiter_launch"', effect: "skip",
    why: "Learned from 41 settled cases since 21 Nov. 34 lost more than SOL over 24h.",
    missedUsd: 35, dumpsAvoided: 21, runnersMissed: 3, hitRate: 87, excess30d: 2.4,
    plain: "Skips coins where the 10 biggest wallets hold more than 30%. It fired 63 times this week and saved about $412, at a cost of $35 in runners it missed.",
    fdr: 0.01, holdout: { n: 12, excess: 2.1 }, hub: "Holders", createdDay: 0.37,
    versions: [
      v("v3", "Skip if top-10 > 30%", "1 Dec 09:12:40 WAT", "cr_0412", true, { kind: "tightened", change: "Limit tightened from 45% to 30%.", reason: "Consolidation found 11 more dumps between 30% and 45%. The 3 runners in that band cost $35, the dumps would have cost $186." }),
      v("v2", "Skip if top-10 > 45%", "29 Nov 14:03:11 WAT", "tobi@", false, { kind: "tightened", change: "Limit tightened from 60% to 45% by hand.", reason: "6 coins between 45% and 60% lost 22% more than SOL on average, so Tobi lowered the limit." }),
      v("v1", "Skip if top-10 > 60%", "21 Nov 08:47:02 WAT", "cr_0388", false, { kind: "created", change: "Created with a 60% limit.", reason: "Learned from 9 launches where whales held most of the supply. 8 of them dumped within 24 hours." }),
    ],
  },
  {
    id: "P-02", kind: "playbook", sentence: "Buys small on clean launches under 20 minutes old", scope: "Personal", status: "active",
    fires7d: [5, 6, 4, 7, 6, 7, 6], firesTotal: 41, n: 58, ci: [0.09, 0.31], savedUsd: 296,
    condition: "age_min < 20 AND top10_holders_pct < 35 AND deployer_launches_24h < 2", effect: "buy size_usd=50",
    why: "Promoted from 58 settled cases since 18 Nov. 36 beat SOL over 24h.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 62, excess30d: 1.9,
    plain: "Buys $50 of clean launches in their first 20 minutes. Across 41 buys it made about $296 more than holding SOL would have.",
    fdr: 0.04, holdout: { n: 14, excess: 1.4 }, hub: "Age + volume", createdDay: 0,
    versions: [
      v("v2", "Buy $50 under 20m age", "28 Nov 10:20:05 WAT", "cr_0401", true, { kind: "resized", change: "Size halved to $50 and window shortened from 30 to 20 minutes.", reason: "Launches 20 to 30 minutes old beat SOL only 41% of the time, so the window shrank and the size came down while evidence builds." }),
      v("v1", "Buy $100 under 30m age", "18 Nov 09:00:00 WAT", "cr_0371", false, { kind: "created", change: "Created at $100 for launches under 30 minutes.", reason: "Promoted from 31 settled buys; clean early launches beat SOL 64% of the time." }),
    ],
  },
  {
    id: "R-09", kind: "rule", sentence: "Skips tokens whose deployer launched 3 or more tokens in 24h", scope: "Network", status: "active",
    fires7d: [3, 4, 5, 3, 4, 5, 4], firesTotal: 28, n: 33, ci: [0.12, 0.4], savedUsd: 218,
    condition: "deployer_launches_24h >= 3", effect: "skip", why: "Learned from 33 settled cases across the network since 15 Nov.",
    missedUsd: 0, dumpsAvoided: 14, runnersMissed: 1, hitRate: 82, excess30d: 2.1,
    plain: "Skips coins from creators who launched 3 or more coins in the last day. Learned across the network, it saved about $218 over 28 fires.",
    fdr: 0.03, holdout: { n: 9, excess: 1.7 }, hub: "Deployer", createdDay: 0,
    versions: [v("v1", "Skip if deployer launched 3+ tokens in 24h", "15 Nov 12:00:00 WAT", "cr_0352", true, { kind: "created", change: "Created at 3 launches in 24 hours.", reason: "Across the network, 33 coins from serial launchers trailed SOL by 27% on average." })],
  },
  {
    id: "R-11", kind: "rule", sentence: "Skips Jupiter pools under $40k", scope: "Personal", status: "active",
    fires7d: [2, 3, 3, 2, 3, 3, 3], firesTotal: 19, n: 27, ci: [0.05, 0.33], savedUsd: 134,
    condition: 'pool_usd < 40000 AND venue = "jupiter"', effect: "skip", why: "Learned from 27 settled cases since 22 Nov. Loosened on 27 Nov after refused trades would have won.",
    missedUsd: 41, dumpsAvoided: 9, runnersMissed: 2, hitRate: 76, excess30d: 1.2,
    plain: "Skips Jupiter coins whose trading pool holds less than $40k. It saved about $134, and was loosened once after it refused trades that would have won.",
    fdr: 0.08, holdout: { n: 8, excess: 0.6 }, hub: "Liquidity", createdDay: 1.6,
    versions: [
      v("v2", "Skip if pool < $40k on Jupiter", "27 Nov 16:40:00 WAT", "cr_0399", true, { kind: "loosened", change: "Limit loosened from $60k to $40k.", reason: "4 trades it refused with pools between $40k and $60k would have won, beating SOL by 18% on average. Below $40k it was still right 9 times in 11." }),
      v("v1", "Skip if pool < $60k on Jupiter", "22 Nov 14:20:00 WAT", "cr_0381", false, { kind: "created", change: "Created at a $60k pool limit.", reason: "Thin pools on Jupiter dumped hardest: 14 of 18 under $60k trailed SOL." }),
    ],
  },
  {
    id: "R-17", kind: "rule", sentence: "Halves size when SOL is down more than 2% intraday", scope: "Personal", status: "paused",
    fires7d: [1, 1, 0, 1, 1, 1, 1], firesTotal: 6, n: 19, ci: [-0.04, 0.29], savedUsd: null,
    condition: "sol_intraday_return < -0.02", effect: "size x0.5", why: "Learned from 19 settled cases since 22 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 47, excess30d: -0.6,
    pausedNote: "Auto-paused 2 Dec 18:00 WAT: 30-day excess turned negative (−0.6%).",
    plain: "Halved the size of buys on days SOL was down more than 2%. It stopped helping, so the kill switch paused it on 2 Dec.",
    fdr: 0.31, holdout: { n: 6, excess: -0.9 }, hub: "Market regime", createdDay: 1.46,
    versions: [v("v1", "Halve size when SOL is down > 2% intraday", "22 Nov 11:00:00 WAT", "cr_0380", true, { kind: "created", change: "Created: size × 0.5 when SOL is down over 2% that day.", reason: "On red SOL days, 19 launch buys did 9% worse than on green days." })],
  },
];

/** Playbooks that live only in the graph today (the list shows P-02). */
export const EXTRA_PLAYBOOKS: Rule[] = [
  {
    id: "P-04", kind: "playbook", sentence: "Buys small when a deployer with a good record launches", scope: "Network", status: "active",
    fires7d: [2, 3, 3, 2, 3, 3, 3], firesTotal: 19, n: 22, ci: [0.06, 0.29], savedUsd: 88,
    condition: "deployer_win_rate_30d >= 0.6 AND deployer_launches_30d >= 3", effect: "buy size_usd=40", why: "Promoted from 22 settled cases across the network since 25 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 59, excess30d: 1.1,
    plain: "Buys $40 when a creator whose last coins mostly beat SOL launches again. About $88 ahead of SOL across 19 buys.",
    fdr: 0.09, holdout: { n: 7, excess: 0.8 }, hub: "Deployer", createdDay: 4.2,
    versions: [v("v1", "Buy $40 when a good deployer launches", "25 Nov 10:00:00 WAT", "cr_0394", true, { kind: "created", change: "Created at $40.", reason: "Creators with 3+ launches and a 60% record beat SOL on their next coin 59% of the time." })],
  },
  {
    id: "P-05", kind: "playbook", sentence: "Takes half off at 2× on Jupiter launches", scope: "Personal", status: "active",
    fires7d: [1, 2, 2, 1, 2, 2, 1], firesTotal: 11, n: 17, ci: [0.02, 0.25], savedUsd: 61,
    condition: 'position_multiple >= 2 AND venue = "jupiter"', effect: "sell fraction=0.5", why: "Promoted from 17 settled cases since 28 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 65, excess30d: 0.9,
    plain: "Sells half a position once it doubles on Jupiter, locking in gains. About $61 kept that would have been given back.",
    fdr: 0.12, holdout: { n: 5, excess: 0.7 }, hub: "Liquidity", createdDay: 7.3,
    versions: [v("v1", "Sell half at 2×", "28 Nov 07:00:00 WAT", "cr_0400", true, { kind: "created", change: "Created at 2×.", reason: "Of 17 Jupiter positions that doubled, 11 gave back more than half the gain within 24 hours." })],
  },
  {
    id: "P-07", kind: "playbook", sentence: "Holds Predict YES under 0.35 when the news is confirmed", scope: "Personal", status: "active",
    fires7d: [0, 1, 1, 1, 1, 1, 1], firesTotal: 6, n: 11, ci: [-0.02, 0.33], savedUsd: 24,
    condition: 'market = "predict" AND yes_price < 0.35 AND news_confirmed = true', effect: "hold", why: "Promoted from 11 settled cases since 30 Nov.",
    missedUsd: 0, dumpsAvoided: 0, runnersMissed: 0, hitRate: 55, excess30d: 0.4,
    plain: "Keeps prediction bets on YES when the price is under 35 cents and the news is confirmed. Early: 6 holds, about $24 ahead.",
    fdr: 0.22, holdout: null, hub: "Market regime", createdDay: 9.3,
    versions: [v("v1", "Hold YES under 0.35 on confirmed news", "30 Nov 07:00:00 WAT", "cr_0408", true, { kind: "created", change: "Created.", reason: "11 prediction markets with confirmed news resolved YES 7 times from under 35 cents." })],
  },
];

/** Every rule and playbook the console can open. */
export const ALL_MEMORY: Rule[] = [...RULES, ...EXTRA_PLAYBOOKS];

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
