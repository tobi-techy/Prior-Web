/**
 * Runtime schemas for the Prior API responses the console reads.
 * Source of truth: tobi-techy/PRIOR prior/api/routes/*.py and prior/core/models.py.
 * Every mapper parses with these first, so a backend shape change fails loudly at the boundary.
 */
import { z } from "zod";

const ts = z.string(); // ISO-8601 UTC from prior.checklist.time.format_utc, e.g. 2026-11-30T00:00:00Z
const num = z.number();
const nnum = z.number().nullable();

export const pageOf = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), next_cursor: z.string().nullable(), trace_id: z.string().optional() });

export const ApiErrorSchema = z.object({ error: z.object({ type: z.string(), message: z.string(), field: z.string().optional() }) });

/* /health (public) */
export const HealthSchema = z.object({
  status: z.string(),
  version: z.string(),
  as_of: ts,
  worker_alive: z.boolean().nullable(),
  last_cycle_at: ts.nullable(),
  stale_after_seconds: num,
  cases_recorded: num,
  cases_settled: num,
  last_checkback_at: ts.nullable(),
  last_distill_at: ts.nullable(),
  due: nnum,
  deferred: nnum,
  failed: nnum,
});

/* Case (prior/core/models.py Case, via case_out) */
export const RetrievedSchema = z.object({ type: z.enum(["rule", "playbook", "case"]), id: z.string(), known_at: ts, matched: z.boolean().nullable().optional(), score: nnum.optional() });
export const CheckBackSchema = z.object({
  id: z.string(),
  case_id: z.string(),
  horizon: z.string(),
  due_at: ts,
  status: z.enum(["pending", "settled", "failed", "expired"]),
  known_at: ts,
  price_usd: nnum,
  liquidity_usd: nnum,
  sol_price_usd: nnum,
  resolution: z.enum(["yes", "no"]).nullable(),
  implied_probability: nnum,
  source: z.string().nullable(),
  attempts: num,
  error: z.string().nullable(),
  event_at: ts.nullable(),
  synthetic: z.boolean(),
});
export const AttributionSchema = z.object({
  benchmark: z.string().nullable().optional(),
  benchmark_return_pct: nnum.optional(),
  excess_return_pct: nnum.optional(),
  decision_return_pct: nnum.optional(),
  luck_flag: z.string().nullable().optional(),
  refused_by: z.string().nullable().optional(),
  refusal_evidence: z.array(z.string()).optional(),
  counterfactual_pct: nnum.optional(),
});
export const OutcomeSchema = z.union([
  z.object({ case_id: z.string(), status: z.literal("pending") }),
  z.object({
    case_id: z.string(),
    version: num,
    settled_at: ts,
    settled_by: z.string(),
    label: z.string(),
    pnl_usd: nnum,
    pnl_pct: nnum,
    price_path: z.record(z.string(), num),
    /** Prediction cases carry the Brier score of the probability the case stated. */
    brier: nnum.optional(),
    counterfactual_pnl_usd: nnum,
    known_at: ts,
    status: z.enum(["open", "partially_settled", "settled", "superseded"]),
    attribution: AttributionSchema.nullable(),
    disputed: z.boolean(),
  }),
]);
/**
 * Case execution (prior/core/models.py Execution). Only `status` is required: the on-chain proof
 * fields (tx_sig, fills, filled_pct, slippage_pct, fees_usd, explorer_url) are optional and nullable,
 * so responses from before POST /cases/{id}/execution landed still parse.
 */
export const FillSchema = z.object({ qty: num, price: num, at: ts }).passthrough();
export const ExecutionSchema = z
  .object({
    status: z.string(),
    quote_price: nnum.optional(),
    fill_price: nnum.optional(),
    tx_sig: z.string().nullable().optional(),
    fills: z.array(FillSchema).nullable().optional(),
    filled_pct: nnum.optional(),
    slippage_pct: nnum.optional(),
    fees_usd: nnum.optional(),
    explorer_url: z.string().nullable().optional(),
  })
  .passthrough();
const AuditRuleSchema = z.object({
  kind: z.enum(["rule", "playbook"]),
  id: z.string(),
  handle: z.string().nullable().optional(),
  known_at: ts,
  text: z.string().nullable().optional(),
});

/** The lookahead audit, as POST /cases/{id}/replay returns it and as GET /cases/{id} stores it. */
export const ReplayAuditBodySchema = z.object({
  case_id: z.string(),
  cutoff: ts,
  replay_match: z.boolean(),
  objects_touched: num,
  objects: z.array(z.object({ type: z.string(), id: z.string(), known_at: ts })),
  max_known_at: ts.nullable(),
  violations: z.array(z.object({ detail: z.string() })),
  excluded_as_future: z.record(z.string(), num),
  passed: z.boolean(),
  trace_id: z.string(),
  visible: z.array(AuditRuleSchema).optional(),
  excluded: z.array(AuditRuleSchema).optional(),
  notes: z.array(z.string()).optional(),
});

/**
 * Execution quality (prior/services/execution_quality.py quality_out): one fill against CoinGecko's
 * price for the minute it landed in. `pending` is a fill with no measurement stored yet.
 */
export const ExecutionQualitySchema = z.union([
  z.object({ status: z.literal("pending") }),
  z.object({
    status: z.enum(["measured", "not_measured"]),
    case_id: z.string(),
    execution_version: num,
    version: num,
    known_at: ts,
    source: z.string().nullable(),
    endpoint: z.string().nullable(),
    candle_time: ts.nullable(),
    reference_price: nnum,
    fill_price: nnum,
    fill_at: ts.nullable(),
    side: z.enum(["buy", "sell"]).nullable(),
    qty: nnum,
    notional_usd: nnum,
    slippage_bps: nnum,
    slippage_usd: nnum,
    fees_usd: nnum,
    total_cost_usd: nnum,
    reason: z.string().nullable(),
  }),
]);

/** The window summary GET /overview returns: measured fills and what they cost. */
export const WindowQualitySchema = z.object({
  window: z.string(),
  fills: num,
  measured: num,
  not_measured: num,
  pending: num,
  median_slippage_bps: nnum,
  total_slippage_usd: nnum,
  total_fees_usd: nnum,
  total_hidden_cost_usd: nnum,
});

/**
 * The market a case was decided in, as the API reports it: one row per fact, with the source it
 * came from and when it was read, or `status: "missing"` for a fact the snapshot never carried.
 */
export const MarketFactSchema = z.object({
  key: z.string(),
  label: z.string(),
  unit: z.string(),
  value: num.nullable(),
  source: z.string(),
  known_at: ts.nullable(),
  status: z.enum(["present", "missing"]),
});

export const MarketSchema = z.object({
  seen_at: ts,
  facts: z.array(MarketFactSchema),
  regime_tags: z.array(z.string()),
  /** True when the console's tags were derived from the facts at read time, not stored at record time. */
  regime_derived: z.boolean(),
});

export const CaseSchema = z.object({
  id: z.string(),
  agent_id: z.string(),
  subject_id: z.string().nullable(),
  env: z.enum(["test", "live"]),
  kind: z.enum(["spot", "prediction", "perp"]),
  action: z.string(),
  arm: z.string().nullable(),
  instrument: z.object({ chain: z.string(), mint: z.string(), symbol: z.string(), market_id: z.string().nullable(), venue: z.string().nullable() }),
  decided_at: ts,
  snapshot: z.object({ seen_at: ts, facts: z.record(z.string(), z.unknown()) }),
  /** The market facts the snapshot carried, as GET /cases/{id} reports them (prior/api/routes/market.py). */
  market: MarketSchema.optional(),
  reasoning: z.string().nullable(),
  recalled: z.object({ trace_id: z.string(), cutoff: ts, retrieved: z.array(RetrievedSchema), max_known_at: ts.nullable() }).nullable(),
  recorded_at: ts,
  known_at: ts,
  synthetic: z.boolean(),
  size: z.object({ quote_ccy: z.string(), quote_amount: num, leverage: nnum, probability: nnum }).nullable(),
  execution: ExecutionSchema.nullable(),
  check_backs: z.array(CheckBackSchema),
  warnings: z.array(z.string()),
  trace_id: z.string().nullable(),
  outcome: OutcomeSchema.nullable(),
  /**
   * Stored replay summary. Pending until the worker has audited the case, and null in the case rows
   * GET /overview returns for a case nothing has audited yet.
   */
  audit: z
    .object({ state: z.enum(["pending", "passed", "failed"]), passed: z.boolean().nullable(), violations: nnum })
    .nullable()
    .optional(),
  /**
   * The stored lookahead audit. Absent until one has been recorded. The console reads this and
   * does not recompute the gate.
   */
  replay: ReplayAuditBodySchema.nullable().optional(),
  /** How the fill priced against CoinGecko's minute candle. Null without a fill; absent on older responses. */
  execution_quality: ExecutionQualitySchema.nullable().optional(),
});
export const CasePageSchema = pageOf(CaseSchema);
export const CheckBackPageSchema = pageOf(CheckBackSchema);

/* GET /v1/cases?fields=summary (prior/api/routes/common.py case_summary) */
export const CaseSummarySchema = z.object({
  id: z.string(),
  agent_id: z.string(),
  subject_id: z.string().nullable(),
  env: z.enum(["test", "live"]),
  kind: z.enum(["spot", "prediction", "perp"]),
  action: z.string(),
  instrument: z.object({ chain: z.string(), mint: z.string(), symbol: z.string(), market_id: z.string().nullable(), venue: z.string().nullable() }),
  decided_at: ts,
  size: z.object({ quote_ccy: z.string(), quote_amount: num, leverage: nnum, probability: nnum }).nullable(),
  warnings: z.array(z.string()),
  synthetic: z.boolean(),
  /** Not in case_summary yet; when the API adds it the list shows the proof without a console change. */
  execution: ExecutionSchema.nullable().optional(),
  outcome: z
    .union([
      z.object({ status: z.literal("pending") }),
      z.object({
        status: z.string(),
        label: z.string(),
        pnl_usd: nnum,
        pnl_pct: nnum,
        counterfactual_pnl_usd: nnum,
        settled_at: ts,
        settled_by: z.string(),
        disputed: z.boolean(),
        excess_return_pct: nnum,
        benchmark_return_pct: nnum,
      }),
    ])
    .nullable(),
});
/** The paged summary list also carries `total`, the row count for the same sort and search. */
export const CaseSummaryPageSchema = pageOf(CaseSummarySchema).extend({ total: num.nullable().optional() });

/* GET /v1/checkbacks?view=joined (prior/api/routes/checkbacks.py _row) */
export const CheckBackJoinedSchema = z.object({
  id: z.string(),
  case_id: z.string(),
  horizon: z.string(),
  deciding: z.boolean(),
  status: z.enum(["pending", "settled", "failed", "expired"]),
  due_at: ts,
  known_at: ts,
  attempts: num,
  error: z.string().nullable(),
  /** The price source the last read used, when the API names one. */
  source: z.string().nullable().optional(),
  /** When the last reading scheduled its next retry, when it scheduled one. */
  next_retry_at: ts.nullable().optional(),
  case: z.object({
    action: z.string(),
    kind: z.enum(["spot", "prediction", "perp"]),
    size_usd: nnum,
    subject_id: z.string().nullable(),
    instrument: z.object({ symbol: z.string(), venue: z.string().nullable(), chain: z.string() }),
    decided_at: ts,
    seen_at: ts,
    execution_status: z.string(),
  }),
  decided_by: z.union([
    z.object({ kind: z.literal("rule"), rule_id: z.string(), handle: z.string(), version_id: z.string() }),
    z.object({ kind: z.literal("agent") }),
  ]),
  price: z.object({ at_decision: nnum, at_check: nnum }),
  sol: z.object({ at_decision: nnum, at_check: nnum }),
  token_move_pct: nnum,
  sol_move_pct: nnum,
  excess_pct: nnum,
  outcome: z.enum(["saved", "missed", "correct_take", "bad_take"]).nullable(),
  effect_usd: nnum,
  /** Realised P&L once the case settled, and the fee its execution recorded. Null means unknown. */
  pnl_usd: nnum.optional(),
  fees_usd: nnum.optional(),
});
export const CheckBackJoinedPageSchema = pageOf(CheckBackJoinedSchema);

/* GET /v1/whoami (prior/api/routes/whoami.py) */
export const WhoAmISchema = z.object({
  key: z.object({ id: z.string(), name: z.string(), prefix: z.string(), env: z.string(), scopes: z.array(z.string()) }),
  agent: z.object({ id: z.string(), name: z.string(), created_at: ts.nullable(), cases: num, first_case_at: ts.nullable(), last_case_at: ts.nullable() }),
  owner: z.object({ name: z.string().nullable(), email: z.string().nullable() }).nullable(),
  plan: z.object({ id: z.string(), name: z.string() }),
  server: z.object({ version: z.string(), as_of: ts }),
});

/* /overview */
const metric = z.object({ value: num, previous: num, delta: num });
export const OverviewSchema = z.object({
  as_of: ts,
  window: z.enum(["24h", "7d", "30d"]),
  metrics: z.object({ trades_taken: metric, trades_skipped: metric, win_rate: metric, losses_avoided_usd: metric }),
  daily_saved: z.array(z.object({ day: z.string(), saved_usd: num })),
  memory_health: z.object({
    rules_active: num,
    rules_waiting: num,
    last_rule_learned: ts.nullable(),
    replay: z.object({ passed: num, total: num }),
    late_checkbacks: num,
    deferred_checkbacks: num,
  }),
  needs_input: z.array(z.string()),
  changes: z.array(z.string()),
  recent_decisions: z.array(CaseSchema),
  /** Fills in the window and what they cost. Absent on responses from before Step 1 landed. */
  execution_quality: WindowQualitySchema.nullable().optional(),
});

/* /rules (lineage view) and /memory (one row per version) */
export const MemoryItemSchema = z.object({
  id: z.string(),
  handle: z.string(),
  agent_id: z.string(),
  kind: z.enum(["rule", "playbook"]),
  version: num,
  status: z.enum(["proposed", "current", "replaced", "revoked", "paused"]),
  text: z.string(),
  known_at: ts,
  valid_from: ts,
  valid_to: ts.nullable(),
  subject_id: z.string().nullable(),
  evidence: z.array(z.string()),
  synthetic: z.boolean(),
});
export const RuleSchema = z.object({
  id: z.string(),
  rule_id: z.string(),
  handle: z.string(),
  agent_id: z.string(),
  subject_id: z.string().nullable(),
  kind: z.enum(["rule", "playbook"]),
  status: z.enum(["proposed", "current", "replaced", "revoked", "paused"]),
  version: num,
  text: z.string(),
  condition: z.record(z.string(), z.unknown()),
  effect: z.object({ type: z.string(), value: nnum }),
  evidence: z.array(z.string()),
  evidence_count: num,
  valid_from: ts,
  valid_to: ts.nullable(),
  known_at: ts,
  synthetic: z.boolean(),
  stats: z
    .object({
      fired: num,
      saved_usd: num,
      missed_usd: num,
      dumps_avoided: num,
      runners_missed: num,
      hit_rate: num,
      // The gate writes its measurement onto the version once; this is the same evidence Evals shows.
      fires_7d: z.array(num).optional(),
      mean_edge_pct: nnum.optional(),
      ci: z.object({ low: num, high: num }).nullable().optional(),
      n_effective: nnum.optional(),
      p_value: nnum.optional(),
      q_value: nnum.optional(),
      holdout: z.object({ n: num, mean_edge_pct: nnum, ci_low: nnum, ci_high: nnum }).nullable().optional(),
      excess_30d_pct: nnum.optional(),
    })
    .passthrough(),
  versions: z.array(MemoryItemSchema.extend({ change: z.object({ change: z.string(), at: ts }).nullable() })),
});
export const RulePageSchema = pageOf(RuleSchema);

/* GET /v1/memory/graph (prior/api/routes/memory.py memory_graph) */
export const MemoryGraphNodeSchema = z.object({
  id: z.string(),
  type: z.enum(["signal", "rule", "playbook", "case", "outcome"]),
  label: z.string(),
  state: z.enum(["review", "checking", "active", "paused", "settled", "win", "loss"]),
  plain: z.string(),
  dev: z.string(),
  evidence: num,
  hub: z.string().nullable().optional(),
  scope: z.enum(["Personal", "Agent"]).optional(),
  known_at: ts,
  open: z.enum(["rule", "case", "none"]),
});
export const MemoryGraphEdgeSchema = z.object({ a: z.string(), b: z.string(), kind: z.enum(["signal", "supports", "contradicts", "used", "settled"]) });
export const MemoryGraphSchema = z.object({
  as_of: ts,
  nodes: z.array(MemoryGraphNodeSchema),
  edges: z.array(MemoryGraphEdgeSchema),
  counts: z.object({ rules: num, cases: num, outcomes: num }),
  truncated: z.boolean(),
});

/* /subjects */
export const SubjectSchema = z.object({
  id: z.string(),
  external_id: z.string(),
  agent_id: z.string(),
  known_at: ts,
  created_at: ts,
  synthetic: z.boolean(),
  stats: z.object({ cases: num, settled: num, pnl_usd: num, trades: num, skips: num, win_rate: num, rules: num, rules_proposed: num }),
  rules: z.array(MemoryItemSchema),
});
export const SubjectPageSchema = pageOf(SubjectSchema);

/* /evals/latest and /evals/published */
const armMetrics = z.record(z.string(), z.number().nullable());
const evalArm = z.object({ name: z.string(), metrics: armMetrics });
export const EvalSchema = z.object({
  id: z.string(),
  dataset: z.string().nullable(),
  mode: z.string().nullable(),
  arms: z.array(evalArm),
  // A walk-forward run keys the held-out slice by arm name. The published comparison sends the same arm rows.
  holdout: z.union([z.record(z.string(), armMetrics), z.array(evalArm)]),
  deltas: z.record(z.string(), z.record(z.string(), z.number().nullable())),
  disagreements: z.array(z.string()),
  known_at: ts,
  trace_id: z.string().nullable().optional(),
  synthetic: z.boolean(),
  attribution: z.string().optional(),
  benchmark: z.string().optional(),
  note: z.string().optional(),
  separates_arms: z.boolean().optional(),
});

/* /keys. kind and expires_at are v8: session and service keys are filtered out of the list, but a
   row still says what it is and when it dies. created_by is the console user that made it. */
export const KeyKindSchema = z.enum(["user", "session", "service", "bootstrap"]);
export const KeyCreatorSchema = z.object({ key_id: z.string().optional(), name: z.string().optional(), cli: z.literal(true).optional() });
export const KeySchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  env: z.enum(["test", "live"]),
  scopes: z.array(z.enum(["record", "recall", "read", "admin"])),
  agent_id: z.string(),
  kind: KeyKindSchema.nullable().optional(),
  expires_at: ts.nullable().optional(),
  created_by: KeyCreatorSchema.nullable().optional(),
  created_at: ts,
  known_at: ts,
  revoked_at: ts.nullable(),
  synthetic: z.boolean(),
});
export const KeyPageSchema = pageOf(KeySchema);
export const KeyCreatedSchema = KeySchema.extend({ token: z.string() });

/* /usage */
export const UsageRowSchema = z.object({ id: z.string(), day: z.string(), key_id: z.string(), key_name: z.string().nullable(), prefix: z.string().nullable(), calls: num, errors: num });
export const UsagePageSchema = pageOf(UsageRowSchema);

/* GET /v1/usage/summary (prior/api/routes/usage.py) */
export const UsageSummarySchema = z.object({
  period: z.object({ start: ts, end: ts }),
  plan: z.object({ id: z.string(), name: z.string(), cases_per_month: nnum.optional(), calls_per_day: nnum.optional() }).passthrough().nullable(),
  used: z.object({ cases: num, recalls: num.optional(), active_rules: num.optional(), calls_today: num, errors_today: num }),
  resets_at: ts,
});

/* GET /v1/adapters (prior/api/routes/adapters.py): price sources read by check-backs */
export const AdapterSchema = z.object({ id: z.string(), name: z.string(), status: z.string(), last_status: z.string().nullable().optional(), last_sync: ts.nullable(), readings: num, failed: num });
export const AdapterPageSchema = pageOf(AdapterSchema);

/* GET /v1/evals (prior/api/routes/evals.py _row): one row per past eval run */
export const EvalRunSchema = z.object({ id: z.string(), dataset: z.string(), mode: z.string(), known_at: ts, cases: num, prior_minus_no_memory_pct: nnum.optional(), ci_low: nnum.optional(), ci_high: nnum.optional() });
export const EvalRunPageSchema = pageOf(EvalRunSchema);

/* /recall */
export const RecallSchema = z.object({
  trace_id: z.string(),
  as_of: ts,
  decision_hint: z.string().nullable(),
  size_multiplier: nnum,
  rules: z.array(
    z.object({ id: z.string(), handle: z.string(), version: num, kind: z.string(), condition: z.record(z.string(), z.unknown()), scope: z.string(), effect: z.object({ type: z.string(), value: nnum }), text: z.string(), matched: z.boolean().nullable(), known_at: ts, subject_id: z.string().nullable() }),
  ),
  playbooks: z.array(z.unknown()),
  similar_cases: z.array(z.unknown()),
  retrieved: z.array(RetrievedSchema),
  max_known_at: ts.nullable(),
  degraded: z.boolean(),
});

/* POST /cases/{id}/replay. The body schema is declared above CaseSchema, which stores the same object. */
export const ReplaySchema = ReplayAuditBodySchema;

/* GET /cases/{id}/similar: settled neighbours of one case, nearest first. */
export const SimilarRowSchema = z.object({
  case_id: z.string(),
  symbol: z.string(),
  similarity: num,
  action: z.string(),
  label: z.string().nullable(),
  excess_return_pct: nnum,
  settled_at: ts.nullable(),
});
export const SimilarPageSchema = pageOf(SimilarRowSchema);

/* GET /cases/{id}/trace: the four phases of the recall that produced one case. */
export const TraceSchema = z.object({
  trace_id: z.string(),
  steps: z.array(z.object({ at: ts, step: z.string(), ms: num, detail: z.string() })),
});

export type ApiHealth = z.infer<typeof HealthSchema>;
export type ApiCase = z.infer<typeof CaseSchema>;
export type ApiExecutionQuality = z.infer<typeof ExecutionQualitySchema>;
export type ApiWindowQuality = z.infer<typeof WindowQualitySchema>;
export type ApiCheckBack = z.infer<typeof CheckBackSchema>;
export type ApiOverview = z.infer<typeof OverviewSchema>;
export type ApiRule = z.infer<typeof RuleSchema>;
export type ApiMemoryGraphNode = z.infer<typeof MemoryGraphNodeSchema>;
export type ApiMemoryGraphEdge = z.infer<typeof MemoryGraphEdgeSchema>;
export type ApiMemoryGraph = z.infer<typeof MemoryGraphSchema>;
export type ApiSubject = z.infer<typeof SubjectSchema>;
export type ApiEval = z.infer<typeof EvalSchema>;
export type ApiKeyRow = z.infer<typeof KeySchema>;
export type ApiKeyCreated = z.infer<typeof KeyCreatedSchema>;
export type ApiUsageRow = z.infer<typeof UsageRowSchema>;
export type ApiRecall = z.infer<typeof RecallSchema>;
export type ApiReplay = z.infer<typeof ReplaySchema>;
export type ApiCaseSummary = z.infer<typeof CaseSummarySchema>;
export type ApiCaseSummaryPage = z.infer<typeof CaseSummaryPageSchema>;
export type ApiCheckBackJoined = z.infer<typeof CheckBackJoinedSchema>;
export type ApiCheckBackJoinedPage = z.infer<typeof CheckBackJoinedPageSchema>;
export type ApiWhoAmI = z.infer<typeof WhoAmISchema>;
export type ApiSimilarRow = z.infer<typeof SimilarRowSchema>;
export type ApiSimilarPage = z.infer<typeof SimilarPageSchema>;
export type ApiTrace = z.infer<typeof TraceSchema>;
export type ApiExecution = z.infer<typeof ExecutionSchema>;
export type ApiUsageSummary = z.infer<typeof UsageSummarySchema>;
export type ApiAdapter = z.infer<typeof AdapterSchema>;
export type ApiEvalRun = z.infer<typeof EvalRunSchema>;
