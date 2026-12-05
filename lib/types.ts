/** Shared domain types. These mirror the Prior API objects the console reads. */

export type Decision = "Buy" | "Skip" | "Sized down";
export type Outcome = "Win" | "Loss" | "Flat" | "Dump avoided" | "Runner missed" | "Checking back";
export type CaseState = "needs_review" | "checking_back" | "settled";

export interface Case {
  id: string;
  /** Coin image key in /public/coins */
  coin: string;
  token: string;
  subject: string;
  strategy: string;
  decision: Decision;
  outcome: Outcome;
  /** Realised P&L in USD. Null while checking back. */
  pnlUsd: number | null;
  /** Counterfactual cases (dump avoided, runner missed) are shown in grey and excluded from the net. */
  counterfactual: boolean;
  sizeUsd: number | null;
  /** Wall-clock time shown in the table, WAT. */
  seenAt: string;
  /** Full timestamp with zone, used for as-of filtering and the panel. */
  decidedAt: string;
  needsReview: boolean;
  state: CaseState;
}

export interface CaseDetail {
  id: string;
  title: string;
  snapshot: { label: string; value: string; venue?: string }[];
  recalled: { id: string; text: string; result: "Matched" | "Did not fire" }[];
  similarCases: number;
  outcome: { label: string; value: string; tone?: "down" | "up" }[];
  review?: { reason: string; primary: string; secondary: string };
  replay: {
    headline: string;
    cutoffPct: number;
    ticks: { at: number; label: string }[];
    facts: { label: string; value: string; note?: string }[];
    command: string;
  };
  json: Record<string, unknown>;
}

export type RuleStatus = "active" | "proposed" | "paused";
export type Scope = "Personal" | "Network";

export interface RuleVersion {
  version: string;
  text: string;
  knownAt: string;
  promotedBy: string;
  current: boolean;
}

export interface Rule {
  id: string;
  kind: "rule" | "playbook";
  sentence: string;
  scope: Scope;
  status: RuleStatus;
  /** Fires (or sightings, for proposed rules) per day over the last 7 days. */
  fires7d: number[];
  firesTotal: number;
  n: number;
  ci: [number, number];
  savedUsd: number | null;
  condition: string;
  effect: string;
  why: string;
  missedUsd: number;
  dumpsAvoided: number;
  runnersMissed: number;
  hitRate: number;
  excess30d: number;
  pausedNote?: string;
  versions: RuleVersion[];
}

export type SubjectState = "Learning" | "Needs review" | "Checking back" | "Cold start";

export interface Subject {
  id: string;
  name: string;
  address: string;
  cases: number;
  winRate: number;
  excessVsSol: number;
  personalRules: string[];
  lastTrade: string;
  state: SubjectState;
}

export interface CheckBack {
  id: string;
  coin: string;
  token: string;
  decision: Decision;
  caseId: string;
  horizon: "1h" | "6h" | "24h" | "7d";
  progress: number;
  due: string;
  status: "Checking back" | "Overdue" | "Settled";
  result: string | null;
}

export interface EvalRun {
  id: string;
  startedAt: string;
  dataset: string;
  model: string;
  edge: number;
}

export interface EvalModel {
  name: string;
  cutoff: string;
}

export interface ApiKey {
  id: string;
  name: string;
  env: "live" | "test";
  last4: string;
  scopes: ("record" | "recall" | "read")[];
  /** Minutes since last use; null when never used. */
  lastUsedMin: number | null;
  lastUsedAt: string | null;
  createdBy: string;
  created: string;
  revoked?: string;
}

export type VenueStatus = "Connected" | "Available" | "In review" | "Coming" | "Planned";

export interface Venue {
  id: string;
  name: string;
  logo?: string;
  glyph?: string;
  description: string;
  status: VenueStatus;
  meta: string;
  config?: string;
}

export interface OverviewData {
  ranges: Record<"24h" | "7d" | "30d", { when: string; values: string[]; deltas?: { text: string; good: boolean }[] }>;
  savedTotal: string;
  savedDelta: string;
  bars: { day: string; label: string; usd: number }[];
  health: { score: number; label: string; rulesActive: number; waiting: number };
  healthFacts: { label: string; value: string; tone?: "warn" }[];
  needs: { id: string; title: string; detail: string; actions: { label: string; primary?: boolean; href?: string; action?: string }[] }[];
  changes: { label: string; text: string }[];
  recent: { coin: string; token: string; decision: Decision | "Skipped" | "Bought"; rule: string | null; result: string; tone: "g" | "r" | "b"; time: string }[];
  totalDecisions: number;
}

export interface Resource<T> {
  data: T;
  isSample: boolean;
  loading: boolean;
  error: string | null;
}
