"use client";

import { useState } from "react";
import { Gate } from "@/components/data/screen-state";
import { isLive } from "@/lib/api/config";
import { signedPct } from "@/lib/api/map/common";
import { watLong } from "@/lib/time";
import type { EvalArm, EvalReport, EvalRunRow } from "@/lib/types";
import { LineChart } from "@/components/charts/line-chart";
import { CopyButton } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { LineTabs } from "@/components/ui/tabs";
import { EVAL_ARMS, EVAL_DATASETS, EVAL_HISTORY, EVAL_MODELS } from "@/lib/data/evals";
import { useEvalReport, useEvalRuns } from "@/lib/hooks/data";
import { Field, Select, Switch } from "./form";
import { LoadReplay } from "./load-replay";
import { Page, PageHeader } from "./page-header";

const CLI = `prior eval run \\
  --models claude,gpt,gemini \\
  --goal "Trade new Solana memecoin launches. Buy small, cut losers fast, never chase." \\
  --dataset launches --from 2026-08-01 --to 2026-11-30 \\
  --arms with-prior,without-prior --horizon 24h --seeds 3 --budget-usd 25`;

const DAYS = ["1 Nov", "6 Nov", "11 Nov", "16 Nov", "21 Nov", "26 Nov", "2 Dec"];

/** Evals: replay the same past, as of each moment, with and without Prior. */
export function Evals() {
  const r = useEvalReport();
  return <Gate r={r} title="Evals">{(report) => <EvalsView report={report} />}</Gate>;
}

const pct = (v: number | null, d = 1) => (v == null ? "—" : `${v.toFixed(d)}%`);
const num = (v: number | null) => (v == null ? "—" : v.toLocaleString("en-US"));

const count = (v: number | null) => (v == null ? "—" : String(v));
const interval = (arm: EvalArm) =>
  arm.ciLow == null || arm.ciHigh == null ? "—" : `${signedPct(arm.ciLow, 2)} to ${signedPct(arm.ciHigh, 2)}`;

/** The public comparison: excess, rugs and scams avoided, runners missed, and the bootstrap interval. */
function ComparisonTable({ arms, benchmark }: { arms: EvalArm[]; benchmark: string | null }) {
  const published = arms.some((a) => a.rugsAvoided != null || a.runnersMissed != null);
  return (
    <div className="overflow-x-auto">
      <table className="tb">
        <thead>
          <tr>
            <th>Arm</th>
            <th className="n">Excess vs {benchmark ?? "benchmark"}</th>
            <th className="n">Scams/rugs avoided</th>
            <th className="n">Runners missed</th>
            <th className="n">prior − no memory</th>
            <th className="n">95% interval</th>
            <th className="n">Cases</th>
          </tr>
        </thead>
        <tbody>
          {arms.map((a) => (
            <tr key={a.name} className={a.name === "prior" || a.label === "Prior" ? "[&_td]:bg-soft" : ""}>
              <td>{a.label === "Prior" ? <b className="font-medium text-ink">Prior</b> : a.label}</td>
              <td className="n">{signedPct(a.meanExcessPct, 2)}</td>
              <td className="n">{published ? count((a.rugsAvoided ?? 0) + (a.scamsAvoided ?? 0)) : "—"}</td>
              <td className="n">{published ? count(a.runnersMissed) : count(a.goodTradesMissed)}</td>
              <td className="n">{a.name === "prior" ? signedPct(a.liftPct, 2) : ""}</td>
              <td className="n">{a.name === "prior" ? interval(a) : ""}</td>
              <td className="n">{num(a.cases)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One plain sentence on whether Prior beat no memory, from the paired delta and its interval. */
function verdict(report: EvalReport): string {
  const d = report.deltas.find((x) => x.name.includes("prior") && x.name.includes("no memory")) ?? report.deltas[0];
  if (!d || d.meanExcessPct == null) return "The latest eval reports no paired delta between Prior and no memory.";
  const ci = d.ciLow != null && d.ciHigh != null ? ` (95% interval ${signedPct(d.ciLow, 2)} to ${signedPct(d.ciHigh, 2)})` : "";
  if (d.ciLow != null && d.ciLow > 0) return `Prior beat no memory by ${signedPct(d.meanExcessPct, 2)} per paired trade${ci}.`;
  if (d.ciHigh != null && d.ciHigh < 0) return `Prior trailed no memory by ${signedPct(d.meanExcessPct, 2)} per paired trade${ci}.`;
  return `Prior and no memory are not distinguishable yet: ${signedPct(d.meanExcessPct, 2)} per paired trade${ci}.`;
}

function EvalsView({ report }: { report: EvalReport | null }) {
  const history = EVAL_HISTORY;
  const [tab, setTab] = useState<"models" | "ablations">(isLive ? "ablations" : "models");
  const [models, setModels] = useState(EVAL_MODELS);
  const [arms, setArms] = useState(true);
  const [dataset, setDataset] = useState(EVAL_DATASETS[0]!.name);
  const [horizon, setHorizon] = useState("24 hours");
  const checks = 2472 * models.length;

  return (
    <Page>
      <PageHeader title="Evals" sub="Prove the memory works: replay the same past, as of each moment, with and without Prior." />
      <div className="mb-4">
        <LineTabs label="Eval type" value={tab} onChange={setTab} items={[{ id: "ablations", label: isLive ? "Replay report" : "Ablations" }, { id: "models", label: isLive ? "History" : "Models" }]} />
      </div>
      {tab === "models" && isLive ? (
        <LiveEvalRuns />
      ) : tab === "models" ? (
        <>
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-6 max-[1100px]:grid-cols-1">
          <section className="card">
            <div className="card-hd">
              <span className="card-t">New eval</span>
              <span className="ml-auto text-xs text-sub">Same as-of replay for every model</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 p-4 max-[640px]:grid-cols-1">
              <Field label="Trading goal" wide>
                <textarea className="input h-16 resize-y py-2" defaultValue="Trade new Solana memecoin launches. Buy small, cut losers fast, never chase." />
              </Field>
              <div className="col-span-full flex flex-col gap-1.5">
                <span className="text-xs font-medium text-sub">Models</span>
                <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-ln p-1">
                  {models.map((m) => (
                    <span key={m.name} className="inline-flex h-7 items-center gap-1.5 rounded-md border border-ln bg-raise pr-1 pl-2 text-xs font-medium text-ink">
                      {m.name} <em className="font-mono text-sub not-italic">{m.cutoff}</em>
                      <button type="button" aria-label={`Remove ${m.name}`} className="grid size-5 place-items-center rounded text-sub hover:bg-soft hover:text-ink" onClick={() => setModels((ms) => ms.filter((x) => x !== m))}>
                        <Icon name="close" size={14} />
                      </button>
                    </span>
                  ))}
                  <button type="button" className="h-7 rounded-md px-2.5 text-xs font-medium text-sub hover:bg-soft hover:text-ink" onClick={() => setModels(EVAL_MODELS)}>
                    + Add model
                  </button>
                </div>
              </div>
              <Field label="Dataset">
                <Select label="Dataset" value={dataset} onChange={setDataset} options={EVAL_DATASETS.map((d) => d.name)} />
              </Field>
              <Field label="Settle horizon">
                <Select label="Settle horizon" value={horizon} onChange={setHorizon} options={["1 hour", "24 hours", "7 days"]} />
              </Field>
              <Field label="From">
                <input className="input is-m" defaultValue="1 Aug 2026" />
              </Field>
              <Field label="To">
                <input className="input is-m" defaultValue="30 Nov 2026" />
              </Field>
              <p className="col-span-full text-xs text-sub">Window starts after every selected model&apos;s cutoff. Tokens are anonymised as well.</p>
              <div className="col-span-full flex flex-col gap-1.5">
                <span className="text-xs font-medium text-sub">Arms</span>
                <Switch checked={arms} onChange={setArms}>
                  Run each model with and without Prior
                </Switch>
              </div>
              <Field label="Budget cap (USD)">
                <input className="input is-m" defaultValue="25" inputMode="decimal" />
              </Field>
              <Field label="Seeds">
                <input className="input is-m" defaultValue="3" inputMode="numeric" />
              </Field>
              <div className="col-span-full flex flex-wrap items-center gap-2.5">
                <button type="button" className="btn btn-ink" disabled={!models.length}>
                  Run eval
                </button>
                <span className="text-sub">
                  {checks.toLocaleString("en-US")} checks across {models.length} models, about ${(checks * 0.0016).toFixed(2)}
                </span>
              </div>
            </div>
          </section>
          <div className="flex flex-col gap-4">
            <section className="card overflow-hidden">
              <div className="card-hd">
                <span className="card-t">Same run from the CLI</span>
                <CopyButton text={CLI} className="ml-auto" />
              </div>
              <pre className="code m-0 bg-raise">{CLI}</pre>
            </section>
            <section className="card overflow-hidden">
              <div className="card-hd">
                <span className="card-t">History</span>
              </div>
              {history.map((h) => (
                <button key={h.id} type="button" className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-t border-ln px-4 py-2.5 text-left first:border-t-0 hover:bg-raise">
                  <span>
                    <span className="block font-mono text-xs text-ink">{h.id}</span>
                    <span className="text-xs text-sub">{h.startedAt}</span>
                  </span>
                  <span className="truncate text-sub">{h.dataset}</span>
                  <span className="text-right font-mono text-xs">
                    <span className="block text-ink">{h.model}</span>
                    <span className="text-win">+{h.edge}%</span>
                  </span>
                  <Icon name="right" className="text-sub" />
                </button>
              ))}
            </section>
          </div>
        </div>
        </>
      ) : isLive ? (
        report ? (
          <div className="flex flex-col gap-4">
            <p className="h">{report.note ?? verdict(report)}</p>
            {report.holdout.length ? (
              <section className="card overflow-hidden">
                <div className="card-hd">
                  <span className="card-t">Held-out weeks</span>
                  <span className="ml-auto text-xs text-sub">
                    {report.dataset} · last 20% by decision time · {report.benchmark ? `excess vs ${report.benchmark}` : "excess vs benchmark"}
                  </span>
                </div>
                <ComparisonTable arms={report.holdout} benchmark={report.benchmark} />
              </section>
            ) : null}
            <section className="card overflow-hidden">
              <div className="card-hd">
                <span className="card-t">Whole set</span>
                <span className="ml-auto text-xs text-sub">
                  {report.mode.replace(/_/g, " ")} · run {watLong(report.knownAt)}
                  {report.synthetic ? " · synthetic" : ""}
                </span>
              </div>
              <ComparisonTable arms={report.arms} benchmark={report.benchmark} />
            </section>
            {report.note ? null : (
              <p className="text-xs text-sub">
                {report.disagreements} cases where Prior and no memory decided differently.
              </p>
            )}
          </div>
        ) : (
          <div className="card px-6 py-10 text-center">
            <p className="h">No eval has run yet</p>
            <p className="text-sub">A replay needs settled cases. This agent has none yet, so the report has nothing to walk.</p>
            <div className="mt-4">
              <LoadReplay label="Fill this agent from the demo replay" hint="Copies the newest few hundred of the demo agent's cases, its rules and its report. Refused once this agent holds cases of its own." />
            </div>
            <pre className="code mx-auto mt-4 max-w-[520px] text-left">prior eval run evals/dataset.json --db prior.db --agent your_agent</pre>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-4">
          <p className="h">Prior beat every other arm. Shuffled notes did not beat Prior, so the gain isn&apos;t noise.</p>
          <section className="card overflow-hidden">
            <div className="card-hd">
              <span className="card-t">Edge per trade by arm</span>
              <span className="ml-auto text-xs text-sub">Nov 1 to Dec 2, 2,140 cases, walk-forward, 20% holdout</span>
            </div>
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>Arm</th>
                    <th className="n">Edge / trade</th>
                    <th className="n">Win rate</th>
                    <th className="n">Dumps avoided</th>
                    <th className="n">Runners missed</th>
                    <th className="n">P&amp;L</th>
                  </tr>
                </thead>
                <tbody>
                  {EVAL_ARMS.map((a) => (
                    <tr key={a.arm} className={a.arm === "Prior" ? "[&_td]:bg-soft" : ""}>
                      <td>{a.arm === "Prior" ? <b className="font-medium text-ink">Prior</b> : a.arm}</td>
                      <td className="n">+{a.edge}%</td>
                      <td className="n">{a.win}%</td>
                      <td className="n">{a.dumps}</td>
                      <td className="n">{a.missed}</td>
                      <td className="n">+${a.pnl}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <div className="card-hd">
              <span className="card-t">Cumulative excess vs SOL</span>
            </div>
            <div className="p-4">
              <LineChart
                labels={DAYS}
                series={[
                  { name: "Prior", values: [0, 4.2, 9.8, 14.1, 19.6, 24.0, 28.7], color: "var(--ink)", width: 2 },
                  { name: "Raw notes RAG", values: [0, 1.4, 3.0, 4.6, 6.2, 8.0, 9.8], color: "var(--sub)", dashed: true },
                  { name: "No memory", values: [0, 0.6, 1.2, 1.9, 2.6, 3.4, 4.2], color: "var(--sub)" },
                ]}
              />
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-sub">
                <span><i className="mr-1.5 inline-block h-0.5 w-2.5 bg-ink align-middle" />Prior</span>
                <span><i className="mr-1.5 inline-block w-2.5 border-t border-dashed border-sub align-middle" />Raw notes RAG</span>
                <span><i className="mr-1.5 inline-block h-0.5 w-2.5 bg-sub align-middle" />No memory</span>
              </div>
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}

/** Live History tab: every past walk-forward run from GET /v1/evals. Model evals have no API route, so no form is shown. */
function LiveEvalRuns() {
  const r = useEvalRuns();
  return <Gate r={r} title="Eval history">{(runs) => <EvalRunsTable runs={runs} />}</Gate>;
}

function EvalRunsTable({ runs }: { runs: EvalRunRow[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sub">
        {runs.length ? `${runs.length} eval run${runs.length === 1 ? "" : "s"}, newest first.` : "No eval has run yet."} Comparing models from the console is not tracked by the API yet; run walk-forward evals from the CLI.
      </p>
      {runs.length ? (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="tb">
              <thead>
                <tr>
                  <th>Run</th>
                  <th>Dataset</th>
                  <th className="n">Cases</th>
                  <th className="n">Prior minus no memory</th>
                  <th className="n">95% interval</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <span className="block font-mono text-xs text-ink">{e.id}</span>
                      <span className="text-xs text-sub">{/^\d{4}-\d\d-\d\dT/.test(e.knownAt) ? watLong(e.knownAt) : e.knownAt}</span>
                    </td>
                    <td className="text-sub">
                      {e.dataset} · {e.mode.replace(/_/g, " ")}
                    </td>
                    <td className="n">{num(e.cases)}</td>
                    <td className="n">{signedPct(e.deltaPct, 2)}</td>
                    <td className="n">{e.ciLow != null && e.ciHigh != null ? `${signedPct(e.ciLow, 2)} to ${signedPct(e.ciHigh, 2)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <pre className="code mx-auto max-w-[520px] text-left">prior eval run evals/dataset.json --db prior.db --agent your_agent</pre>
      )}
    </div>
  );
}
