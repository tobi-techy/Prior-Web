import type { EvalModel, EvalRun } from "@/lib/types";

export const EVAL_MODELS: EvalModel[] = [
  { name: "Claude Sonnet 4.5", cutoff: "2025-07" },
  { name: "GPT-5", cutoff: "2024-10" },
  { name: "Gemini 2.5 Pro", cutoff: "2025-01" },
];

export const EVAL_DATASETS = [
  { id: "launches", name: "Memecoin launches", note: "Pump.fun, 4,120 tokens" },
  { id: "predict", name: "Jupiter Predict resolved markets", note: "860" },
  { id: "custom", name: "Custom upload", note: "CSV or JSONL" },
];

export const EVAL_HISTORY: EvalRun[] = [
  { id: "ev_0412", startedAt: "3 Dec 18:20", dataset: "Memecoin launches", model: "Claude Sonnet", edge: 3.1 },
  { id: "ev_0398", startedAt: "2 Dec 22:05", dataset: "Jupiter Predict resolved markets", model: "Gemini 2.5", edge: 2.2 },
];

/** Ablations: edge per trade for each arm, Nov 1 to Dec 2, 2,140 cases, walk-forward, 20% holdout. */
export const EVAL_ARMS = [
  { arm: "No notebook", edge: 0.6, win: 49, dumps: 12, missed: 9, pnl: 84 },
  { arm: "Raw notes RAG", edge: 1.4, win: 52, dumps: 18, missed: 8, pnl: 196 },
  { arm: "Rules without check-back", edge: 2.7, win: 55, dumps: 26, missed: 11, pnl: 378 },
  { arm: "Prior", edge: 4.1, win: 58, dumps: 31, missed: 6, pnl: 574 },
  { arm: "Shuffled notes", edge: 0.4, win: 48, dumps: 10, missed: 10, pnl: 56 },
];

/** The ablation table above as an EvalReport, so sample and live render through one component. */
export const SAMPLE_EVAL: import("@/lib/types").EvalReport = {
  id: "ev_sample",
  dataset: "Memecoin launches (sample)",
  mode: "walk_forward",
  knownAt: "2026-12-02T09:00:00Z",
  arms: EVAL_ARMS.map((a) => ({ name: a.arm, label: a.arm, cases: 2140, skips: null, winRatePct: a.win, meanExcessPct: a.edge, totalExcessPct: null, lossesAvoidedPct: null, goodTradesMissed: a.missed, rugsAvoided: null, scamsAvoided: null, runnersMissed: a.missed, liftPct: null, ciLow: null, ciHigh: null })),
  benchmark: null,
  note: null,
  separatesArms: null,
  holdout: [],
  deltas: [],
  disagreements: 0,
  synthetic: true,
};
