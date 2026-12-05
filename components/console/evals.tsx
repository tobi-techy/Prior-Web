"use client";

import { useState } from "react";
import { LineChart } from "@/components/charts/line-chart";
import { CopyButton } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { LineTabs } from "@/components/ui/tabs";
import { EVAL_ARMS, EVAL_DATASETS, EVAL_MODELS } from "@/lib/data/evals";
import { useEvalHistory } from "@/lib/hooks/data";
import { Field, Select, Switch } from "./form";
import { Page, PageHeader } from "./page-header";

const CLI = `prior eval run \\
  --models claude,gpt,gemini \\
  --goal "Trade new Solana memecoin launches. Buy small, cut losers fast, never chase." \\
  --dataset launches --from 2026-08-01 --to 2026-11-30 \\
  --arms with-prior,without-prior --horizon 24h --seeds 3 --budget-usd 25`;

const DAYS = ["1 Nov", "6 Nov", "11 Nov", "16 Nov", "21 Nov", "26 Nov", "2 Dec"];

/** Evals: replay the same past, as of each moment, with and without Prior. */
export function Evals() {
  const { data: history, isSample } = useEvalHistory();
  const [tab, setTab] = useState<"models" | "ablations">("models");
  const [models, setModels] = useState(EVAL_MODELS);
  const [arms, setArms] = useState(true);
  const [dataset, setDataset] = useState(EVAL_DATASETS[0]!.name);
  const [horizon, setHorizon] = useState("24 hours");
  const checks = 2472 * models.length;

  return (
    <Page>
      <PageHeader title="Evals" sub="Prove the memory works: replay the same past, as of each moment, with and without Prior." sample={isSample} />
      <div className="mb-4">
        <LineTabs label="Eval type" value={tab} onChange={setTab} items={[{ id: "models", label: "Models" }, { id: "ablations", label: "Ablations" }]} />
      </div>
      {tab === "models" ? (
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
