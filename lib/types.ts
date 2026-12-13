/** Shared domain types. These mirror the Prior API objects the console reads. */
import type { ExecutionProof } from "./proof";

export type Decision = "Buy" | "Skip" | "Sized down" | "Sell" | "Bet yes" | "Bet no" | "Long" | "Short" | "Close";
export type Outcome = "Win" | "Loss" | "Flat" | "Dump avoided" | "Runner missed" | "Rug" | "Resolved yes" | "Resolved no" | "Checking back";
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
  /** Return on the position, %. Null until settled or when the API has none. */
  pnlPct?: number | null;
  /** Return in excess of the SOL benchmark, %. */
  excessPct?: number | null;
  /** True when the API marks the row synthetic (seeded or fixture data). */
  synthetic?: boolean;
  /** On-chain proof of the execution. Undefined or null when the response carried no execution field. */
  proof?: ExecutionProof | null;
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

/** One fact the snapshot carried at decision time, or a dash when it carried none. */
export interface MarketFact {
  key: string;
  label: string;
  /** "usd" | "minutes" | "count" — how the value reads. */
  unit: string;
  value: number | null;
  /** Where the read came from: `coingecko` or `coingecko_onchain`. */
  source: string;
  knownAt: string | null;
  present: boolean;
}

/** The market the case was decided in. Nothing here is read now; it is what the snapshot held. */
export interface MarketAtDecision {
  seenAt: string;
  facts: MarketFact[];
  regimeTags: string[];
  /** True when the tags were derived from the facts at read time because none were stored. */
  regimeDerived: boolean;
}

export interface CaseDetail {
  id: string;
  title: string;
  /** Realised P&L from the API, and the same figure net of execution fees when the API sends them. */
  pnlUsd?: number | null;
  feesUsd?: number | null;
  netPnlUsd?: number | null;
  /** Plain-language reason at the top of the panel. */
  why: { headline: string; detail: string };
  inputs: DecisionInput[];
  nearest: SimilarCase[];
  audit: {
    state: "passed" | "failed" | "not_run";
    passed: boolean;
    line: string;
    cutoff?: string;
    maxKnownAt?: string | null;
    objectsTouched?: number;
    /** Rules and playbooks visible_at(T) kept. */
    visible: { kind: "rule" | "playbook"; id: string; handle?: string | null; knownAt: string; text?: string | null }[];
    /** Rules and playbooks visible_at(T) excluded because they were known later. */
    excluded: { kind: "rule" | "playbook"; id: string; handle?: string | null; knownAt: string; text?: string | null }[];
  };
  trace: TraceStep[];
  snapshot: { label: string; value: string; venue?: string }[];
  /** The market at decision time: every fact with its source and read time, or a dash. */
  market: MarketAtDecision;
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
  /** On-chain proof of the execution: tx signature, explorer link, fill numbers. Absent in sample mode. */
  proof?: ExecutionProof | null;
  /** How this fill priced against CoinGecko's minute candle. Null without a fill, absent in sample mode. */
  executionQuality?: ExecutionQuality | null;
  /** ISO instant the agent decided. Drives the replay log's times. */
  decidedAt?: string;
  /** What the agent decided and on which token, for the replay log's Decide row. */
  decision?: Decision;
  token?: string;
  /** Every scheduled check-back, in horizon order. */
  checkBacks?: CaseCheckBack[];
  /** Rules or playbooks this case produced once it settled. */
  learned?: { id: string; kind: "rule" | "playbook" }[];
}

/** One fill measured against CoinGecko's price for the minute it landed in. */
export type ExecutionQuality =
  | { status: "pending" }
  | {
      /** "measured" carries the numbers; "not_measured" carries only the reason. */
      status: "measured" | "not_measured";
      source: string | null;
      endpoint: string | null;
      candleTime: string | null;
      knownAt: string;
      referencePrice: number | null;
      fillPrice: number | null;
      slippageBps: number | null;
      slippageUsd: number | null;
      feesUsd: number | null;
      totalCostUsd: number | null;
      notionalUsd: number | null;
      side: "buy" | "sell" | null;
      reason: string | null;
    };

/** What the fills in an overview window cost, from the measured ones only. */
export interface WindowExecutionQuality {
  window: string;
  fills: number;
  measured: number;
  notMeasured: number;
  pending: number;
  medianSlippageBps: number | null;
  totalSlippageUsd: number | null;
  totalFeesUsd: number | null;
  totalHiddenCostUsd: number | null;
}

export interface CaseCheckBack {
  horizon: string;
  /** ISO instant it was due. */
  dueAt: string;
  status: "pending" | "settled" | "failed" | "expired";
  /** Result word for a settled check-back ("−18%", "Win"). */
  result?: string;
  tone?: "win" | "loss";
}

export type RuleStatus = "active" | "proposed" | "paused";
export type Scope = "Personal" | "Network" | "Agent";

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
  /** Fires (or sightings, for proposed rules) per day over the last 7 days. Null when the API has no daily series. */
  fires7d: number[] | null;
  firesTotal: number;
  n: number;
  ci: [number, number] | null;
  savedUsd: number | null;
  condition: string;
  effect: string;
  why: string;
  missedUsd: number;
  dumpsAvoided: number;
  runnersMissed: number;
  hitRate: number;
  excess30d: number | null;
  pausedNote?: string;
  /** One plain sentence with the dollar effect, for non-developers. */
  plain: string;
  /** False discovery rate for the rule's effect, 0 to 1. */
  fdr: number | null;
  /** Result on held-out cases the rule never learned from. */
  holdout: { n: number; excess: number | null } | null;
  /** Signal hub the rule reads in the memory graph. */
  hub: SignalHub | string;
  /** Days since 21 Nov when the first version was known, for the as-of scrubber. */
  createdDay: number;
  versions: RuleVersion[];
  /** Case ids the rule was learned from (live data). */
  evidenceIds?: string[];
  /** True when the API marks the rule synthetic. */
  synthetic?: boolean;
  /** The API object, for the JSON tab (live data). */
  json?: Record<string, unknown>;
}

export type SignalHub = "Holders" | "Liquidity" | "Deployer" | "Age + volume" | "Market regime";

export type SubjectState = "Learning" | "Needs review" | "Checking back" | "Cold start";

export interface Subject {
  id: string;
  name: string;
  address: string;
  cases: number;
  winRate: number;
  excessVsSol: number | null;
  personalRules: string[];
  lastTrade: string;
  state: SubjectState;
}

export type CheckBackOutcome = "saved" | "missed" | "correct_take" | "bad_take";
export type TradeVenue = "Jupiter" | "Raydium" | "Pump.fun" | "Meteora";

/** What decided a trade, from the refuser record: rule:<handle>, screen:<name> or neighbour:<case>. */
export interface DecidedBy {
  kind: "rule" | "screen" | "neighbour" | "playbook" | "agent";
  handle: string;
  /** Plain reason ("the top 10 holders owned 34%, over R-14's 30% limit"). */
  plain: string;
}

export interface CheckBack {
  id: string;
  coin: string;
  token: string;
  venue: TradeVenue | string;
  side: "buy" | "sell";
  decision: Decision;
  /** Size traded, or the size it would have been for a skip. Null when the case has no size. */
  sizeUsd: number | null;
  caseId: string;
  decidedBy: DecidedBy;
  horizon: "1h" | "6h" | "24h" | "7d" | string;
  progress: number;
  /** Short relative due ("in 38m", "Overdue 12m", "2 Dec 09:40"). */
  due: string;
  /** Minutes from now until due; negative when past. Used to sort. */
  dueInMin: number;
  /** Full due time with zone. */
  dueAt: string;
  subject: string;
  status: "Checking back" | "Overdue" | "Settled" | "Failed" | "Expired";
  /** Reads already attempted against the horizon. */
  attempts: number;
  /** The last read's error, when it failed. */
  lastError: string | null;
  /** When the last reading scheduled its next retry, when it scheduled one. */
  nextRetryAt: string | null;
  /** The price source the last read used (for example `coingecko_onchain`), when the API names one. */
  source: string | null;
  /** Token price at decision and at the check (from the API; null when it read none). */
  price: { decision: number | null; now: number | null; settle: number | null };
  /** SOL at decision and at the check. */
  sol: { decision: number | null; end: number | null };
  /** Moves, excess return and dollar effect: all read from GET /v1/checkbacks?view=joined, never computed here. */
  tokenMovePct: number | null;
  solMovePct: number | null;
  excessPct: number | null;
  outcome: CheckBackOutcome | null;
  /** Dollar effect: saved or made is positive, lost or missed is negative. */
  effectUsd: number | null;
  memory: { kind: "confirmed" | "loosened" | "proposed" | "counted" | "paused" | "pending"; text: string; ruleId?: string };
  timeline: { saw: string; decided: string; executed: string | null; checked: string | null };
  /** The recall read: only GET /v1/cases/{id} carries it, so it is null on a check-backs row. */
  dev: {
    asOfCutoff: string | null;
    evidenceIds: string[];
    request: Record<string, unknown> | null;
    response: Record<string, unknown> | null;
    settle: Record<string, unknown> | null;
  };
}

/** The API key, agent, owner, plan and server behind this console (GET /v1/whoami). */
export interface Account {
  keyName: string;
  keyPrefix: string;
  env: string;
  scopes: string[];
  agentId: string;
  agentName: string;
  agentCases: number;
  agentFirstCaseAt: string | null;
  agentLastCaseAt: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  planName: string;
  serverVersion: string;
  /** The instant the API answered, as it returned it. */
  asOf: string;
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

/** What a key is for, from the API's `kind` (session and service keys never reach this list). */
export type KeyKind = "user" | "session" | "service" | "bootstrap";

export interface ApiKey {
  id: string;
  name: string;
  kind: KeyKind;
  env: "live" | "test";
  last4: string;
  /** Public key prefix from the API ("pr_test_e2e756f5"); shown instead of last4 when present. */
  prefix?: string;
  scopes: ("record" | "recall" | "read" | "admin")[];
  /** Minutes since last use; null when never used. */
  lastUsedMin: number | null;
  lastUsedAt: string | null;
  createdBy: string | null;
  created: string;
  /** When the key stops working (session keys only); null for a user key that lives until revoked. */
  expiresAt?: string | null;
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

export type OverviewRange = "24h" | "7d" | "30d";
export interface OverviewKpis {
  when: string;
  values: string[];
  deltas?: { text: string; good: boolean }[];
}

export interface OverviewData {
  /** Key numbers for the selected window: trades taken, skipped, win rate, losses avoided. */
  kpis: OverviewKpis;
  savedTotal: string;
  savedDelta: string;
  bars: { day: string; label: string; usd: number }[];
  /** score is 0 to 100 for the ring; scoreNote says what it measures. */
  health: { score: number | null; scoreNote: string; label: string; rulesActive: number; waiting: number };
  healthFacts: { label: string; value: string; tone?: "warn" }[];
  needs: { id: string; title: string; detail: string; actions: { label: string; primary?: boolean; href?: string; action?: string }[] }[];
  changes: { label: string; text: string }[];
  recent: { id?: string; coin: string; token: string; decision: Decision | "Skipped" | "Bought"; rule: string | null; result: string; tone: "g" | "r" | "b" | ""; time: string }[];
  totalDecisions: number;
  /** What the window's fills cost against CoinGecko's minute candles. Absent in sample mode. */
  executionQuality?: WindowExecutionQuality | null;
}

/** What a screen hook returns. data is undefined only in live mode before the first answer or after a failure. */
export interface Resource<T> {
  data: T | undefined;
  isSample: boolean;
  loading: boolean;
  /** Plain-language error for the UI, or null. */
  error: string | null;
  /** Refetch now (live mode). */
  retry?: () => void;
}

/** One arm of the walk-forward replay eval (GET /v1/evals/latest). Null means the API reported none. */
export interface EvalArm {
  name: string;
  label: string;
  cases: number | null;
  skips: number | null;
  winRatePct: number | null;
  meanExcessPct: number | null;
  totalExcessPct: number | null;
  lossesAvoidedPct: number | null;
  goodTradesMissed: number | null;
  /** Rugs this arm skipped, from the published comparison. Null when the API did not send the count. */
  rugsAvoided: number | null;
  /** Scams this arm skipped. The frozen set has no scam label, so a published row is 0, not a blank. */
  scamsAvoided: number | null;
  /** Cases this arm skipped that settled as a runner missed. */
  runnersMissed: number | null;
  /** This arm's paired lift against no memory. Null on every arm but prior. */
  liftPct: number | null;
  ciLow: number | null;
  ciHigh: number | null;
}

export interface EvalReport {
  id: string;
  dataset: string;
  mode: string;
  knownAt: string;
  arms: EvalArm[];
  holdout: EvalArm[];
  deltas: { name: string; meanExcessPct: number | null; ciLow: number | null; ciHigh: number | null }[];
  disagreements: number;
  synthetic: boolean;
  /** The harness's own benchmark name, when the published comparison sends one. */
  benchmark: string | null;
  /** Why this set does not separate the arms, in the API's words. */
  note: string | null;
  /** False when the interval includes zero. Absent on a walk-forward run that does not say. */
  separatesArms: boolean | null;
}

/** Usage per key over the API's retained window (GET /v1/usage). */
export interface UsageRow {
  id: string;
  day: string;
  keyId: string;
  keyName: string;
  prefix: string | null;
  calls: number;
  errors: number;
}

/** Worker and store liveness from GET /health. */
export interface HealthStatus {
  ok: boolean;
  workerAlive: boolean | null;
  lastCycleAt: string | null;
  casesRecorded: number;
  casesSettled: number;
  due: number | null;
  failed: number | null;
  deferred: number | null;
}

/** One price source the check-backs read, grouped by host from GET /v1/adapters. */
export interface PriceSource {
  host: string;
  /** Distinct feed URLs on this host. */
  feeds: number;
  readings: number;
  failed: number;
  /** Newest sync, ISO when the API's time reads, else the API's own text. */
  lastSync: string | null;
  lastStatus: string | null;
}

/** This month's usage against the plan, from GET /v1/usage/summary. Null limits mean the plan has no cap. */
export interface UsageSummary {
  planName: string | null;
  casesUsed: number;
  casesLimit: number | null;
  /** Recalls that produced a case this month, from GET /v1/usage/summary. */
  recalls: number;
  /** Rule versions that are current and visible at the as-of cutoff. */
  activeRules: number;
  callsToday: number;
  callsLimit: number | null;
  errorsToday: number;
  resetsAt: string;
}

/** One past eval run from GET /v1/evals. */
export interface EvalRunRow {
  id: string;
  dataset: string;
  mode: string;
  knownAt: string;
  cases: number;
  /** Prior minus no memory, mean excess per paired trade, %. */
  deltaPct: number | null;
  ciLow: number | null;
  ciHigh: number | null;
}
