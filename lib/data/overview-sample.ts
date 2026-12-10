/**
 * Sample-mode history for the Overview timeline: the bundled sample cases plus sixty days of older
 * launch-scout decisions, generated from a fixed seed so every render (server and browser) agrees.
 * "Now" is the sample's own clock, Thu 3 Dec 2026 11:26 WAT, the same as the other sample screens.
 */
import type { Case, Decision, Outcome } from "@/lib/types";
import type { CheckInfo } from "@/lib/overview/derive";
import { CASES, EXTRA_CASES } from "./cases";
import { CHECKBACKS } from "./checkbacks";

export const SAMPLE_NOW = Date.parse("2026-12-03T11:26:00+01:00");

const COINS = ["goat", "popcat", "fartcoin", "moodeng", "bome", "pnut", "mew", "wif", "bonk"];
const SKIP_RULES: [string, string][] = [
  ["R-14", "the top 10 holders owned more than 30%, over R-14's limit"],
  ["R-11", "the Jupiter pool held under $40k, below R-11's floor"],
  ["R-09", "the deployer had launched 3 tokens in the last 24h, R-09's limit"],
];
const TAKE_RULES: [string, string][] = [
  ["P-02", "a clean launch under 20 minutes old, P-02's setup"],
  ["P-04", "a deployer with a good record, P-04's setup"],
];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const sig = (r: () => number) => Array.from({ length: 64 }, () => B58[Math.floor(r() * B58.length)]).join("");
const proof = (txSig: string, r: () => number) => ({ status: "filled", txSig, explorerUrl: null, filledPct: 100, slippagePct: Math.round(r() * 120) / 100, feesUsd: Math.round(r() * 30) / 100, fills: 1 });

const iso = (ms: number) => new Date(ms).toISOString();
const watClock = (ms: number) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));

function generate(): { cases: Case[]; checks: Map<string, CheckInfo> } {
  const r = rng(20261203);
  const cases: Case[] = [];
  const checks = new Map<string, CheckInfo>();
  // Older history only: the bundled cases cover 1 to 3 Dec.
  let t = Date.parse("2026-12-01T06:00:00+01:00");
  const floor = SAMPLE_NOW - 62 * 86_400_000;
  let n = 0;
  while (t > floor) {
    t -= Math.round((2 + r() * 6) * 3_600_000);
    const roll = r();
    const decision: Decision = roll < 0.36 ? "Skip" : roll < 0.45 ? "Sized down" : "Buy";
    const coin = COINS[Math.floor(r() * COINS.length)]!;
    const horizon = r() < 0.5 ? "6h" : "24h";
    const due = t + (horizon === "6h" ? 6 : 24) * 3_600_000;
    const settledAt = due + Math.round(r() * 20) * 60_000;
    const size = decision === "Skip" ? null : [30, 40, 50, 60, 80, 100][Math.floor(r() * 6)]!;
    let outcome: Outcome;
    let pnl: number;
    if (decision === "Skip") {
      const avoided = r() < 0.72;
      outcome = avoided ? "Dump avoided" : "Runner missed";
      pnl = avoided ? -Math.round(20 + r() * 130) : Math.round(10 + r() * 90);
    } else {
      const win = r() < 0.62;
      outcome = win ? "Win" : "Loss";
      pnl = win ? Math.round(5 + r() * 140) : -Math.round(5 + r() * 70);
    }
    const [handle, plain] = decision === "Skip" ? SKIP_RULES[Math.floor(r() * SKIP_RULES.length)]! : r() < 0.6 ? TAKE_RULES[Math.floor(r() * TAKE_RULES.length)]! : [null, null];
    const id = `case_s${(0x1a00 + n * 37).toString(16)}`;
    n++;
    cases.push({
      id,
      coin,
      token: coin.toUpperCase(),
      subject: `wallet_${["7xk", "2qd", "9mb", "4hn", "3vc"][n % 5]}`,
      strategy: "launch",
      decision,
      outcome,
      pnlUsd: pnl,
      counterfactual: decision === "Skip",
      sizeUsd: size,
      seenAt: watClock(t),
      decidedAt: iso(t),
      needsReview: false,
      state: "settled",
      proof: decision === "Skip" || r() < 0.08 ? null : proof(sig(r), r),
    });
    checks.set(id, { id: `cb_s${n}`, dueMs: due, checkedMs: settledAt, handle, plain, horizon });
  }
  return { cases, checks };
}

/** The last day, written out so the 24h view reads like a real shift: a few settled, a few still checking back. */
const RECENT: [string, string, Decision, Outcome, number | null, number | null, string | null][] = [
  // id, WAT time, decision, outcome, pnl, size, rule
  ["case_r1c02", "2026-12-02T14:12", "Skip", "Dump avoided", -112, null, "R-14"],
  ["case_r1c07", "2026-12-02T16:40", "Buy", "Win", 64, 80, "P-02"],
  ["case_r1c11", "2026-12-02T19:05", "Skip", "Dump avoided", -46, null, "R-11"],
  ["case_r1c15", "2026-12-02T22:30", "Buy", "Loss", -27, 60, null],
  ["case_r1c19", "2026-12-03T02:18", "Skip", "Runner missed", 38, null, "R-09"],
  ["case_r1c23", "2026-12-03T06:47", "Buy", "Checking back", null, 50, "P-04"],
  ["case_r1c27", "2026-12-03T08:20", "Skip", "Checking back", null, null, "R-14"],
  ["case_r1c31", "2026-12-03T10:41", "Sized down", "Checking back", null, 40, null],
];

function recent(): { cases: Case[]; checks: Map<string, CheckInfo> } {
  const r = rng(1203);
  const cases: Case[] = [];
  const checks = new Map<string, CheckInfo>();
  RECENT.forEach(([id, wat, decision, outcome, pnl, size, handle], i) => {
    const t = Date.parse(`${wat}:00+01:00`);
    const coin = ["moodeng", "goat", "popcat", "bonk", "wif", "pnut", "fartcoin", "mew"][i]!;
    const pending = outcome === "Checking back";
    const due = t + 6 * 3_600_000;
    const plain = handle ? (SKIP_RULES.find(([h]) => h === handle) ?? TAKE_RULES.find(([h]) => h === handle))?.[1] ?? null : null;
    cases.push({
      id,
      coin,
      token: coin.toUpperCase(),
      subject: "wallet_7xk",
      strategy: "launch",
      decision,
      outcome,
      pnlUsd: pnl,
      counterfactual: decision === "Skip" && !pending,
      sizeUsd: size,
      seenAt: watClock(t),
      decidedAt: iso(t),
      needsReview: false,
      state: pending ? "checking_back" : "settled",
      proof: decision === "Skip" ? null : proof(sig(r), r),
    });
    checks.set(id, { id: `cb_r${i}`, dueMs: due, checkedMs: pending ? null : due + 4 * 60_000, handle, plain, horizon: "6h" });
  });
  return { cases, checks };
}

const REC = recent();
const GEN0 = generate();
const GEN = { cases: [...REC.cases, ...GEN0.cases], checks: new Map([...REC.checks, ...GEN0.checks]) };

/** Bundled cases with a sample signature on the trades that were sent, so the execution lane has proof to show. */
function withProof(c: Case, i: number): Case {
  if (c.decision === "Skip" || c.proof) return c;
  const r = rng(9_000 + i);
  return { ...c, proof: proof(sig(r), r) };
}

export const OVERVIEW_SAMPLE_CASES: Case[] = [...CASES, ...EXTRA_CASES].map(withProof).concat(GEN.cases);

/** Check-back facts per case: the bundled check-backs, then the generated history's. */
export function sampleChecks(base: Map<string, CheckInfo>): Map<string, CheckInfo> {
  const m = new Map(base);
  for (const [k, v] of GEN.checks) if (!m.has(k)) m.set(k, v);
  return m;
}

export { CHECKBACKS as SAMPLE_CHECKBACKS };
