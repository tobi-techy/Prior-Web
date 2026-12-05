import type { Subject } from "@/lib/types";

export const SUBJECTS: Subject[] = [
  { id: "wallet_7xk", name: "Main launch wallet", address: "7xKX…q2", cases: 41, winRate: 58, excessVsSol: 3.1, personalRules: ["R-14", "P-02"], lastTrade: "11:31", state: "Learning" },
  { id: "wallet_2qd", name: "Sniper", address: "2qDm…v8", cases: 18, winRate: 44, excessVsSol: 1.2, personalRules: ["R-09"], lastTrade: "10:48", state: "Learning" },
  { id: "wallet_9mb", name: "Momentum", address: "9mBq…k1", cases: 12, winRate: 33, excessVsSol: -0.8, personalRules: ["R-14"], lastTrade: "10:31", state: "Needs review" },
  { id: "wallet_4hn", name: "Copy desk", address: "4hNz…t5", cases: 9, winRate: 56, excessVsSol: 0.6, personalRules: ["R-21"], lastTrade: "09:55", state: "Checking back" },
  { id: "wallet_3vc", name: "Swing", address: "3vCa…p9", cases: 7, winRate: 71, excessVsSol: 2.4, personalRules: ["P-02"], lastTrade: "09:40", state: "Learning" },
  { id: "wallet_8rp", name: "Test wallet", address: "8rPe…w3", cases: 4, winRate: 25, excessVsSol: -1.1, personalRules: [], lastTrade: "09:12", state: "Cold start" },
];

/** Subject filter options in the top bar. */
export const SUBJECT_FILTERS = ["wallet_7xk", "wallet_9mb", "wallet_4hn", "wallet_3vc", "wallet_8rp", "wallet_5tz", "wallet_1ka"];
