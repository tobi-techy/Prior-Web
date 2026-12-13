"use client";

import { useState, type ReactNode } from "react";
import { CodeBlock } from "@/components/ui/code-block";
import { Coin } from "@/components/ui/coin";
import { CopyId } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Tabs } from "@/components/ui/tabs";
import { API_BASE } from "@/lib/api/config";
import { Term } from "@/components/ui/term";
import { OUTCOME_HELP } from "@/lib/data/checkbacks";
import { pctS, usd } from "@/lib/evidence";
import type { CheckBack } from "@/lib/types";
import { useViewMode } from "@/lib/view-mode";
import { CheckBackBadge } from "./check-backs";
import { ViewModeToggle } from "./view-mode-toggle";

type Tab = "overview" | "check" | "settle" | "api";

const price = (n: number | null) => (n == null ? "—" : n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(3)}`);
const pctOr = (n: number | null) => (n == null ? "—" : pctS(n));

function Section({ label, children, className = "" }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mt-[22px] ${className}`}>
      <p className="lab mb-2">{label}</p>
      {children}
    </section>
  );
}

function titleFor(c: CheckBack) {
  const verb = c.decision === "Skip" ? "Skipped" : c.decision === "Sized down" ? "Bought less" : "Bought";
  const when = c.timeline.decided.replace(/:\d\d WAT$/, " WAT");
  if (c.status === "Overdue") return `${verb} $${c.token} on ${c.venue} at ${when}. The check-back is ${c.due.replace("Overdue ", "")} late.`;
  if (c.status !== "Settled") return `${verb} $${c.token} on ${c.venue} at ${when}. Checking back ${c.due}.`;
  const head = `${verb} $${c.token} on ${c.timeline.decided.split(" ").slice(0, 2).join(" ")}.`;
  if (c.excessPct == null || c.effectUsd == null || c.outcome == null) return `${head} Settled; the API returned no excess or dollar effect for this row.`;
  const move = c.excessPct >= 0 ? `beat SOL by ${Math.abs(c.excessPct).toFixed(1)}%` : `trailed SOL by ${Math.abs(c.excessPct).toFixed(1)}%`;
  const money =
    c.outcome === "saved" ? `Skipping saved ${usd(c.effectUsd, false)}.` : c.outcome === "missed" ? `Skipping missed ${usd(Math.abs(c.effectUsd), false)}.` : c.outcome === "correct_take" ? `It made ${usd(c.effectUsd, false)}.` : `It lost ${usd(Math.abs(c.effectUsd), false)}.`;
  return `${head} It ${move}. ${money}`;
}

/** Check-back slide-over: the trade, why Prior decided, prices against SOL, outcome, memory change and timeline. */
export function CheckBackPanel({ cb, open, onClose, onOpenCase, onOpenRule, onPrev, onNext }: { cb: CheckBack | null; open: boolean; onClose: () => void; onOpenCase: (id: string) => void; onOpenRule: (id: string) => void; onPrev?: () => void; onNext?: () => void }) {
  const { dev } = useViewMode();
  const [tab, setTab] = useState<Tab>("overview");
  if (!cb) return <SlideOver open={false} onClose={onClose} title="">{null}</SlideOver>;
  const t = dev ? tab : "overview";
  const [kind, handle] = cb.decidedBy.handle.split(":") as [string, string];
  const ruleId = kind === "rule" || kind === "playbook" ? handle : null;
  const settled = cb.status === "Settled";
  const end = cb.price.settle ?? cb.price.now;
  const verb = cb.decision === "Skip" ? "skip" : cb.decision === "Sized down" ? "buy less" : "buy";
  const decidedWho = kind === "rule" ? `rule ${handle}` : kind === "playbook" ? `playbook ${handle}` : kind === "screen" ? `the ${handle.replace(/_/g, " ")} screen` : kind === "agent" ? "the agent itself" : "a similar past trade";
  const curl = `curl "${API_BASE}/v1/cases/${cb.caseId}" \\\n  -H "Authorization: Bearer $PRIOR_KEY"`;
  const checkCurl = cb.dev.request
    ? `curl -X POST "${API_BASE}/v1/recall" \\\n  -H "Authorization: Bearer $PRIOR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(cb.dev.request)}'`
    : null;
  const close = () => (setTab("overview"), onClose());

  const steps: { label: string; at: string | null; note?: string }[] = [
    { label: "Saw", at: cb.timeline.saw },
    { label: "Decided", at: cb.timeline.decided },
    { label: "Executed", at: cb.timeline.executed, note: cb.decision === "Skip" ? "Not traded: skipped" : undefined },
    { label: "Checked back", at: cb.timeline.checked, note: cb.status === "Overdue" ? `Late · was due ${cb.dueAt.replace(/^\w+ /, "")}` : !settled ? `Due ${cb.dueAt.replace(/^\w+ /, "")}` : undefined },
  ];

  return (
    <SlideOver
      open={open}
      attribution
      onClose={close}
      onPrev={onPrev}
      onNext={onNext}
      width="side"
      title={titleFor(cb)}
      meta={
        <>
          <Coin coin={cb.coin} size={20} />
          {dev ? <CopyId id={cb.id} /> : null}
          <CheckBackBadge c={cb} />
          <span className="text-xs text-sub">
            <Term k="horizon">Horizon</Term> <span className="font-mono text-ink">{cb.horizon}</span> · benchmark <Term k="benchmark">SOL</Term>
          </span>
        </>
      }
      tabs={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {dev ? (
            <Tabs<Tab>
              label="Check-back view"
              value={tab}
              onChange={setTab}
              items={[
                { id: "overview", label: "Overview" },
                { id: "check", label: "prior_check" },
                { id: "settle", label: "Settle" },
                { id: "api", label: "API" },
              ]}
            />
          ) : (
            <span className="text-xs text-sub">Switch to Developer view for ids, JSON and API calls.</span>
          )}
          <ViewModeToggle size="sm" />
        </div>
      }
      footer={
        <>
          <span className="mr-auto text-xs text-sub">{settled ? `Settled ${cb.timeline.checked}` : `Settles ${cb.dueAt}`}</span>
          {ruleId ? (
            <button type="button" className="btn" onClick={() => onOpenRule(ruleId)}>
              Open {ruleId}
            </button>
          ) : null}
          <button type="button" className="btn btn-ink" onClick={() => onOpenCase(cb.caseId)}>
            Open the full case
          </button>
        </>
      }
    >
      {t === "overview" ? (
        <>
          <div className="rounded-[10px] border border-ln bg-soft px-3.5 py-3">
            <p className="lab mb-1.5">What Prior decided</p>
            <p className="text-ink">
              Prior said <b className="font-medium">{verb}</b> because {cb.decidedBy.plain}.
            </p>
            <p className="mt-1 text-sub">
              Decided by {decidedWho}
              {dev ? (
                <>
                  {" "}
                  · <span className="font-mono text-xs text-tx">refuser={cb.decidedBy.handle}</span>
                </>
              ) : null}
              .
            </p>
          </div>

          <Section label="The trade">
            <dl className="grid grid-cols-4 border-y border-ln max-[640px]:grid-cols-2">
              {[
                ["Token", <span key="t" className="inline-flex items-center gap-1.5"><Coin coin={cb.coin} size={16} />${cb.token}</span>],
                ["Venue", cb.venue],
                ["Side", cb.side === "buy" ? "Buy" : "Sell"],
                ["Size", <span key="s"><span className="font-mono">{cb.sizeUsd != null ? `$${cb.sizeUsd}` : "—"}</span>{cb.decision === "Skip" ? <span className="text-sub"> would-be</span> : null}</span>],
              ].map(([l, v], i) => (
                <div key={String(l)} className={`px-3 py-2.5 ${i ? "border-l border-ln max-[640px]:[&:nth-child(3)]:border-l-0" : ""}`}>
                  <dt className="text-xs text-sub">{l}</dt>
                  <dd className="mt-0.5 text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section label={<Term k="check-back">Check-back</Term>}>
            <div className="flex items-center gap-3">
              <span className="relative h-1.5 flex-1 overflow-hidden rounded-sm bg-ln">
                <i className={`absolute inset-y-0 left-0 ${cb.status === "Overdue" ? "bg-warn" : settled ? "bg-sub" : "bg-check"}`} style={{ width: `${cb.progress}%` }} />
              </span>
              <span className="font-mono text-xs text-ink">{cb.progress}%</span>
            </div>
            <p className="mt-1.5 text-xs text-sub">
              {settled ? (
                <>
                  The full <span className="font-mono text-tx">{cb.horizon}</span> passed. Settled <span className="font-mono text-tx">{cb.timeline.checked}</span>.
                </>
              ) : cb.status === "Overdue" ? (
                <>
                  Was due <span className="font-mono text-tx">{cb.dueAt}</span>. Waiting on a fresh price before it settles.
                </>
              ) : (
                <>
                  <span className="font-mono text-tx">{cb.progress}%</span> of the <span className="font-mono text-tx">{cb.horizon}</span> wait is done. Settles <span className="font-mono text-tx">{cb.dueAt}</span>, {cb.due}.
                </>
              )}
            </p>
          </Section>

          <Section label="Price against SOL">
            <div className="overflow-x-auto">
              <table className="w-full text-left [&_td]:h-9 [&_td]:border-b [&_td]:border-ln [&_th]:h-8 [&_th]:border-b [&_th]:border-ln">
                <thead>
                  <tr className="lab">
                    <th className="font-medium">Asset</th>
                    <th className="text-right font-medium">At decision</th>
                    <th className="text-right font-medium">Now</th>
                    <th className="text-right font-medium">At settle</th>
                    <th className="text-right font-medium">Move</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  <tr>
                    <td className="font-sans text-[13px] text-ink">${cb.token}</td>
                    <td className="text-right">{price(cb.price.decision)}</td>
                    <td className="text-right">{cb.price.now != null ? price(cb.price.now) : <span className="text-sub">no read yet</span>}</td>
                    <td className="text-right">{cb.price.settle ? price(cb.price.settle) : <span className="text-sub">pending</span>}</td>
                    <td className="text-right text-ink">{pctOr(cb.tokenMovePct)}</td>
                  </tr>
                  <tr>
                    <td className="font-sans text-[13px] text-ink">
                      SOL <span className="text-xs text-sub">benchmark</span>
                    </td>
                    <td className="text-right">{price(cb.sol.decision)}</td>
                    <td className="text-right">{price(cb.sol.end)}</td>
                    <td className="text-right">{settled ? price(cb.sol.end) : <span className="text-sub">pending</span>}</td>
                    <td className="text-right text-ink">{pctOr(cb.solMovePct)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-2.5 flex flex-wrap items-baseline gap-x-2 text-sub">
              <span>
                <Term k="excess">Excess vs SOL</Term>
              </span>
              <b className="font-mono text-[15px] font-medium text-ink">{pctOr(cb.excessPct)}</b>
              <span>
                {cb.tokenMovePct != null && cb.solMovePct != null ? (
                  <>
                    ${cb.token} {cb.tokenMovePct >= 0 ? "rose" : "fell"} {Math.abs(cb.tokenMovePct).toFixed(1)}% while SOL {cb.solMovePct >= 0 ? "rose" : "fell"} {Math.abs(cb.solMovePct).toFixed(1)}%
                    {settled ? "" : ", so far"}. Measured from {price(cb.price.decision)} to {price(end)}.
                  </>
                ) : (
                  <>
                    The API returned no move for this check-back yet. Prices as it returned them: {price(cb.price.decision)} to {price(end)}.
                  </>
                )}
              </span>
            </p>
          </Section>

          <Section label="Outcome">
            {cb.outcome ? (
              <div className="flex flex-wrap items-start gap-3">
                <CheckBackBadge c={cb} />
                <p className="min-w-0 flex-1 text-ink">
                  {OUTCOME_HELP[cb.outcome]}{" "}
                  {cb.effectUsd == null ? (
                    <span className="text-sub">The API returned no dollar effect for this row.</span>
                  ) : (
                    <>
                      <span className="text-sub">Effect</span> <b className={`font-mono font-medium ${cb.effectUsd >= 0 ? "text-win" : "text-loss"}`}>{usd(cb.effectUsd)}</b>
                    </>
                  )}
                </p>
              </div>
            ) : cb.status === "Failed" ? (
              <p className="text-ink">The last price read failed, so there is no outcome yet. The worker retries on its own and the label is written only when a read succeeds.</p>
            ) : (
              <p className="text-ink">
                No outcome yet. The API writes the label when the horizon ends at <span className="font-mono text-tx">{cb.dueAt}</span>; the console does not project one in the meantime.
              </p>
            )}
          </Section>

          <Section label="What changed in memory">
            <div className="flex items-start gap-2.5">
              <Icon name={cb.memory.kind === "pending" ? "clock" : cb.memory.kind === "proposed" ? "sparkle" : cb.memory.kind === "paused" ? "warn" : "check"} className={`mt-0.5 ${cb.memory.kind === "proposed" ? "text-review" : "text-sub"}`} />
              <p className="min-w-0 flex-1 text-ink">{cb.memory.text}</p>
              {cb.memory.ruleId ? (
                <button type="button" className="btn flex-none" onClick={() => onOpenRule(cb.memory.ruleId!)}>
                  {cb.memory.kind === "proposed" ? `Review ${cb.memory.ruleId}` : `Open ${cb.memory.ruleId}`}
                </button>
              ) : null}
            </div>
          </Section>

          <Section label="Timeline">
            <ol className="grid grid-cols-4 max-[640px]:grid-cols-2 max-[640px]:gap-y-4">
              {steps.map((s, i) => {
                const done = !!s.at;
                return (
                  <li key={s.label} className="relative pr-3">
                    <span className="flex items-center">
                      <span className={`relative z-[1] size-[9px] flex-none rounded-full border ${done ? "border-ink bg-ink" : cb.status === "Overdue" && i === 3 ? "border-warn bg-surface" : "border-sub bg-surface"}`} />
                      {i < steps.length - 1 ? <span className={`ml-1 h-px flex-1 ${steps[i + 1]!.at ? "bg-ink" : "bg-ln"}`} /> : null}
                    </span>
                    <p className="mt-2 text-ink">{s.label}</p>
                    <p className="font-mono text-xs leading-4 text-sub">{s.at ?? "—"}</p>
                    {s.note ? <p className={`text-xs leading-4 ${cb.status === "Overdue" && i === 3 ? "text-warn" : "text-sub"}`}>{s.note}</p> : null}
                  </li>
                );
              })}
            </ol>
          </Section>

          {dev ? (
            <Section label="Developer details">
              <dl className="grid grid-cols-[150px_minmax(0,1fr)] gap-x-3 text-xs [&>dd]:flex [&>dd]:min-h-8 [&>dd]:flex-wrap [&>dd]:items-center [&>dd]:gap-1.5 [&>dd]:border-b [&>dd]:border-ln [&>dt]:flex [&>dt]:min-h-8 [&>dt]:items-center [&>dt]:border-b [&>dt]:border-ln [&>dt]:text-sub">
                <dt>Case id</dt>
                <dd>
                  <CopyId id={cb.caseId} />
                </dd>
                <dt>
                  <Term k="as-of">As-of cutoff</Term>
                </dt>
                <dd className="font-mono text-ink">{cb.dev.asOfCutoff ?? <span className="font-sans text-sub">not in this view: only GET /v1/cases/&#123;id&#125; carries it</span>}</dd>
                <dt>Evidence ids</dt>
                <dd>
                  {cb.dev.asOfCutoff == null ? (
                    <span className="font-sans text-sub">not in this view: only GET /v1/cases/&#123;id&#125; carries it</span>
                  ) : cb.dev.evidenceIds.length ? (
                    cb.dev.evidenceIds.map((e) => <CopyId key={e} id={e} />)
                  ) : (
                    <span className="text-sub">none: no rule fired</span>
                  )}
                </dd>
                <dt>Subject</dt>
                <dd className="font-mono text-ink">{cb.subject}</dd>
              </dl>
            </Section>
          ) : null}
        </>
      ) : null}

      {t === "check" ? (
        cb.dev.request && cb.dev.response ? (
          <div className="flex flex-col gap-3">
            <p className="text-sub">The call your agent made before trading, and what Prior answered.</p>
            <CodeBlock label="Request · POST /v1/recall" code={JSON.stringify(cb.dev.request, null, 2)} />
            <CodeBlock label="Response · 200" code={JSON.stringify(cb.dev.response, null, 2)} />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sub">
              This check-back came from <span className="font-mono text-tx">GET /v1/checkbacks?view=joined</span>, which joins the outcome and the prices onto the case but does not carry the recall call. Open the full case to read the request the agent sent and what Prior answered.
            </p>
            <p className="text-sub">The recall trace is only on <span className="font-mono text-tx">GET /v1/cases/&#123;id&#125;</span>.</p>
          </div>
        )
      ) : null}
      {t === "settle" ? (
        cb.dev.settle ? (
          <div className="flex flex-col gap-3">
            <p className="text-sub">What Prior wrote when the horizon ended. This is what memory learned from.</p>
            <CodeBlock label="Settle payload · webhook check_back.settled" code={JSON.stringify(cb.dev.settle, null, 2)} />
          </div>
        ) : (
          <p className="text-sub">
            Not settled yet. The payload is written at <span className="font-mono text-tx">{cb.dueAt}</span> and sent to your <span className="font-mono text-tx">check_back.settled</span> webhook.
          </p>
        )
      ) : null}
      {t === "api" ? (
        <div className="flex flex-col gap-3">
          <CodeBlock label="cURL · read this check-back" code={curl} />
          {checkCurl ? (
            <CodeBlock label="cURL · replay the original check" code={checkCurl} />
          ) : (
            <p className="text-sub">The original check is not on the joined check-back row, so there is nothing to replay here. Open the full case for the request body.</p>
          )}
          <CodeBlock label="Python" code={`from prior import Prior\np = Prior()\n\ncb = p.check_backs.get("${cb.id}")\nprint(cb.outcome, cb.excess)`} />
        </div>
      ) : null}
    </SlideOver>
  );
}
