import type { OverviewData, OverviewKpis, OverviewRange } from "@/lib/types";

const days = ["20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "1", "2", "3"];
const usd = [40, 65, 30, 90, 55, 70, 120, 60, 85, 140, 95, 110, 160, 20];

export const SAMPLE_KPIS: Record<OverviewRange, OverviewKpis> = {
  "24h": { when: "last 24 hours", values: ["36", "25", "—", "$170"] },
  "7d": {
    when: "last 7 days",
    values: ["254", "158", "61%", "$1,140"],
    deltas: [
      { text: "▲ 8.1%", good: true },
      { text: "▲ 12.5%", good: false },
      { text: "▲ 8 pts", good: true },
      { text: "▲ 22%", good: true },
    ],
  },
  "30d": { when: "last 30 days", values: ["1,080", "608", "—", "$4,320"] },
};

export const OVERVIEW: OverviewData = {
  kpis: SAMPLE_KPIS["7d"]!,
  savedTotal: "$1,140",
  savedDelta: "▲ 22% vs last week",
  bars: days.map((label, i) => ({ label, day: i < 11 ? `${20 + i} Nov` : `${i - 10} Dec`, usd: usd[i] ?? 0 })),
  health: { score: 82, scoreNote: "memory health score", label: "Learning well", rulesActive: 12, waiting: 1 },
  healthFacts: [
    { label: "Replay check", value: "100 / 100 passed" },
    { label: "Check-backs", value: "3 running late", tone: "warn" },
    { label: "Last rule learned", value: "R-14 · 1 Dec" },
  ],
  needs: [
    {
      id: "r21",
      title: "Approve new rule R-21?",
      detail: "Skip coins with fewer than 500 holders after 10 min · seen 12 times",
      actions: [{ label: "Approve", primary: true, action: "approve-r21" }, { label: "Edit", action: "rule:R-21" }],
    },
    {
      id: "moodeng",
      title: "$MOODENG was bought but R-14 should have skipped it",
      detail: "Coin setting was looser than the agent rule",
      actions: [{ label: "Open case", action: "case:case_8f3a21" }, { label: "Fix setting", primary: true, action: "case:case_8f3a21" }],
    },
    {
      id: "late",
      title: "3 check-backs are running late",
      detail: "Waiting 14 min longer than planned",
      actions: [{ label: "View", href: "/console/check-backs" }],
    },
  ],
  changes: [
    { label: "Win rate", text: "Rose to 61%, up 8 points" },
    { label: "Skips", text: "Up to 38% of decisions, mostly R-14" },
    { label: "Biggest save", text: "$WIF dump on 2 Dec, R-11 skipped it" },
    { label: "Missed", text: "6 coins skipped that went up, worth $210" },
  ],
  recent: [
    { coin: "moodeng", token: "MOODENG", decision: "Skipped", rule: "R-14", result: "avoided −$84", tone: "g", time: "13:02" },
    { coin: "wif", token: "WIF", decision: "Bought", rule: null, result: "+$42", tone: "g", time: "12:47" },
    { coin: "bome", token: "BOME", decision: "Sized down", rule: "R-09", result: "checking", tone: "b", time: "12:30" },
    { coin: "pnut", token: "PNUT", decision: "Skipped", rule: "R-11", result: "avoided −$31", tone: "g", time: "12:11" },
    { coin: "mew", token: "MEW", decision: "Bought", rule: "P-02", result: "+$18", tone: "g", time: "11:58" },
    { coin: "popcat", token: "POPCAT", decision: "Bought", rule: null, result: "−$12", tone: "r", time: "11:40" },
  ],
  totalDecisions: 412,
};
