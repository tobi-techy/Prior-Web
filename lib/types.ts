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

/** One signal Prior read before deciding, against the rule limit it was checked with. */
export interface DecisionInput {
  signal: string;
  /** Plain name for non-developers ("Top 10 holders' share"). */
  plain: string;
  value: string;
  threshold: string;
  /** Distance from the limit, signed, with units ("+1 pt over"). */
  margin: string;
  ruleId: string | null;
  result: "tripped" | "passed" | "info";
}

export interface SimilarCase {
  caseId: string;
  coin: string;
  token: string;
  similarity: number;
  decision: Decision;
  outcome: Outcome;
  excess: string;
  settled: string;
}

export interface TraceStep {
  at: string;
  step: string;
  ms: number;
  detail: string;
}

export interface CaseDetail {
  id: string;
  title: string;
  /** Plain-language reason at the top of the panel. */
  why: { headline: string; detail: string };
  inputs: DecisionInput[];
  nearest: SimilarCase[];
  audit: { passed: boolean; line: string };
  trace: TraceStep[];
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
  /** What changed, plainly ("Limit tightened from 45% to 30%"). */
  change?: string;
  /** Why it changed, with the evidence that moved it. */
  reason?: string;
  kind?: "created" | "tightened" | "loosened" | "resized";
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
  /** One plain sentence with the dollar effect, for non-developers. */
  plain: string;
  /** False discovery rate for the rule's effect, 0 to 1. */
  fdr: number;
  /** Result on held-out cases the rule never learned from. */
  holdout: { n: number; excess: number } | null;
  /** Signal hub the rule reads in the memory graph. */
  hub: SignalHub;
  /** Days since 21 Nov when the first version was known, for the as-of scrubber. */
  createdDay: number;
  versions: RuleVersion[];
}

export type SignalHub = "Holders" | "Liquidity" | "Deployer" | "Age + volume" | "Market regime";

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

export type CheckBackOutcome = "saved" | "missed" | "correct_take" | "bad_take";
export type TradeVenue = "Jupiter" | "Raydium" | "Pump.fun" | "Meteora";

/** What decided a trade, from the refuser record: rule:<handle>, screen:<name> or neighbour:<case>. */
export interface DecidedBy {
  kind: "rule" | "screen" | "neighbour" | "playbook";
  handle: string;
  /** Plain reason ("the top 10 holders owned 34%, over R-14's 30% limit"). */
  plain: string;
}

export interface CheckBack {
  id: string;
  coin: string;
  token: string;
  venue: TradeVenue;
  side: "buy" | "sell";
  decision: Decision;
  /** Size traded, or the size it would have been for a skip. */
  sizeUsd: number;
  caseId: string;
  decidedBy: DecidedBy;
  horizon: "1h" | "6h" | "24h" | "7d";
  progress: number;
  /** Short relative due ("in 38m", "Overdue 12m", "2 Dec 09:40"). */
  due: string;
  /** Minutes from now until due; negative when past. Used to sort. */
  dueInMin: number;
  /** Full due time with zone. */
  dueAt: string;
  subject: string;
  status: "Checking back" | "Overdue" | "Settled";
  /** Token price at decision, now, and at settle (null until settled). */
  price: { decision: number; now: number; settle: number | null };
  /** SOL at decision and at now/settle. */
  sol: { decision: number; end: number };
  tokenMovePct: number;
  solMovePct: number;
  excessPct: number;
  outcome: CheckBackOutcome | null;
  /** Dollar effect: saved or made is positive, lost or missed is negative. */
  effectUsd: number;
  memory: { kind: "confirmed" | "loosened" | "proposed" | "counted" | "paused" | "pending"; text: string; ruleId?: string };
  timeline: { saw: string; decided: string; executed: string | null; checked: string | null };
  dev: {
    asOfCutoff: string;
    evidenceIds: string[];
    request: Record<string, unknown>;
    response: Record<string, unknown>;
    settle: Record<string, unknown> | null;
  };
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
