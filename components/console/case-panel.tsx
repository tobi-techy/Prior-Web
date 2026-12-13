"use client";

import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { createCaseShareLink } from "@/app/actions/share";
import { track } from "@/lib/telemetry";
import { isLive } from "@/lib/api/config";
import { key as resourceKey } from "@/lib/api/resources";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { usd } from "@/lib/format";
import { watLong } from "@/lib/time";
import { copyText } from "@/components/ui/copy";
import { CopyButton, CopyId } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Tabs } from "@/components/ui/tabs";
import { Coin, VenueLogo } from "@/components/ui/coin";
import { Term } from "@/components/ui/term";
import { money, count } from "@/lib/api/map/common";
import { API_SNIPPETS } from "@/lib/data/api-snippets";
import { useConsole } from "@/lib/state/console-context";
import { useGuest } from "@/lib/state/guest-context";
import type { CaseDetail, DecisionInput, MarketAtDecision, MarketFact } from "@/lib/types";
import { useViewMode } from "@/lib/view-mode";
import { ExecutionQualityBlock } from "./execution-quality";
import { ReplayLog } from "./replay-log";
import { TxProof } from "./tx-proof";
import { ViewModeToggle } from "./view-mode-toggle";

type Tab = "overview" | "json" | "api" | "trace";

/**
 * Review marks are kept in this browser. The Prior API has no review route, so pretending a mark was
 * written to the server would be a lie the next reload exposes; localStorage is honest about its scope.
 */
const REVIEWS_KEY = "prior:reviewed-cases";
function readReviews(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}
function writeReviews(next: Record<string, boolean>): void {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(next));
  } catch {
    /* a full or blocked store only loses this browser's marks */
  }
}

const RESULT: Record<DecisionInput["result"], [string, BadgeTone]> = { tripped: ["Tripped", "loss"], passed: ["Passed", "neutral"], info: ["Read", "neutral"] };

function Kv({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
      {label}
      <span className="ml-auto text-ink">{children}</span>
    </div>
  );
}

/** Case slide-over: snapshot, what Prior recalled, outcome, review reason and the replay audit. */
export function CasePanel({ detail, loading, open, onClose, onPrev, onNext, onOpenCase, onOpenRule }: { detail: CaseDetail | null; loading?: string | null; open: boolean; onClose: () => void; onPrev?: () => void; onNext?: () => void; onOpenCase: (id: string) => void; onOpenRule: (id: string) => void }) {
  const { dev } = useViewMode();
  const guest = useGuest();
  const { writes } = useConsole();
  const [tab, setTab] = useState<Tab>("overview");
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});
  const [override, setOverride] = useState<Record<string, "retire" | "keep">>({});
  const [rerun, setRerun] = useState(false);
  const [share, setShare] = useState<{ busy?: boolean; url?: string; error?: string }>({});
  const [runId, setRunId] = useState(0);
  const { mutate } = useSWRConfig();
  // Loaded after mount, never during render: the server has no localStorage and must not guess.
  useEffect(() => {
    setReviewed(readReviews());
  }, []);
  if (!detail)
    return (
      <SlideOver open={open && !!loading} onClose={onClose} title="Case">
        <p className="text-sub" role="status">
          {loading}
        </p>
      </SlideOver>
    );
  const isReviewed = reviewed[detail.id];
  const ovr = override[detail.id];
  const t: Tab = dev ? tab : "overview";
  const snip = detail.id === "case_8f3a21" ? API_SNIPPETS.case! : (API_SNIPPETS.case!.map((s) => s.replaceAll("case_8f3a21", detail.id)) as [string, string, string]);

  return (
    <SlideOver
      open={open}
      attribution
      onClose={() => (setTab("overview"), onClose())}
      onPrev={onPrev}
      onNext={onNext}
      title={detail.title}
      meta={
        <>
          {dev ? <CopyId id={detail.id} /> : null}
          {detail.review ? isReviewed ? <Badge tone="win">Reviewed</Badge> : <Badge tone="review">Needs review</Badge> : <Badge>Settled</Badge>}
        </>
      }
      tabs={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {dev ? (
            <Tabs<Tab>
              label="Case view"
              value={tab}
              onChange={setTab}
              items={[
                { id: "overview", label: "Overview" },
                { id: "json", label: "JSON" },
                { id: "api", label: "API" },
                { id: "trace", label: "Trace" },
              ]}
            />
          ) : (
            <span className="text-xs text-sub">Switch to Developer view for ids, JSON, API calls and the trace.</span>
          )}
          <ViewModeToggle size="sm" />
        </div>
      }
    >
      {t === "trace" ? (
        <div>
          <p className="mb-3 text-sub">{detail.trace.length ? "Every step Prior ran for this decision, in order. Times are WAT." : "The API stored no recall trace for this case. The replay audit below re-runs it at the cutoff."}</p>
          <div className="overflow-x-auto">
            <table className="t [&_td]:h-10 [&_th]:static">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Step</th>
                  <th className="text-right">ms</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody className="font-mono text-xs">
                {detail.trace.map((s) => (
                  <tr key={s.step}>
                    <td className="whitespace-nowrap text-sub">{s.at}</td>
                    <td className="whitespace-nowrap text-ink">{s.step}</td>
                    <td className="text-right">{s.ms}</td>
                    <td className="text-tx">{s.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 font-mono text-xs text-sub">total {detail.trace.reduce((a, s) => a + s.ms, 0)} ms</p>
        </div>
      ) : null}
      {t === "json" ? <CodeBlock label="Case object" code={JSON.stringify(detail.json, null, 2)} /> : null}
      {t === "api" ? (
        <div className="flex flex-col gap-3">
          {["cURL", "Python", "CLI"].map((l, i) => (
            <CodeBlock key={l} label={l} code={snip[i]!} />
          ))}
        </div>
      ) : null}
      {t === "overview" ? (
        <>
          <AuditHero detail={detail} onOpenRule={onOpenRule} />
          <MarketAtDecision market={detail.market} />
          <div className="mt-[22px] rounded-[10px] border border-ln bg-soft px-3.5 py-3">
            <p className="lab mb-1.5">Why</p>
            <p className="text-[15px] leading-[22px] font-medium tracking-[-0.2px] text-ink">{detail.why.headline}</p>
            <p className="mt-1 text-tx">{detail.why.detail}</p>
          </div>
          {detail.review ? (
            <div className="mt-3 rounded-[10px] bg-review-bg px-3.5 py-3 text-ink">
              <p className="lab mb-1.5 text-review">Why it needs review</p>
              <p>{detail.review.reason}</p>
              {isLive ? null : ovr ? (
                <p className="mt-2.5 text-sub">{ovr === "retire" ? "Override retired. R-14 now skips wallet_7xk above 30%." : "Override kept at 45% for wallet_7xk."}</p>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-ink" onClick={() => setOverride((o) => ({ ...o, [detail.id]: "retire" }))}>
                    {detail.review.primary}
                  </button>
                  <button type="button" className="btn" onClick={() => setOverride((o) => ({ ...o, [detail.id]: "keep" }))}>
                    {detail.review.secondary}
                  </button>
                </div>
              )}
            </div>
          ) : null}

          <div className="mt-[22px]">
            <p className="lab mb-1.5">What Prior looked at</p>
            <div className="overflow-x-auto">
              <table className="t [&_td]:h-10 [&_th]:static">
                <thead>
                  <tr>
                    <th>Signal</th>
                    <th className="text-right">Value</th>
                    <th>Rule limit</th>
                    <th>
                      <Term k="margin">Margin</Term>
                    </th>
                    <th>Rule</th>
                    <th className="text-right">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.inputs.map((i) => (
                    <tr key={i.signal}>
                      <td>
                        <span className="text-ink">{i.plain}</span>
                        {dev ? <small className="block font-mono text-xs leading-4 text-sub">{i.signal}</small> : null}
                      </td>
                      <td className="text-right font-mono text-xs text-ink">{i.value}</td>
                      <td className="font-mono text-xs whitespace-nowrap">{i.threshold}</td>
                      <td className="text-xs whitespace-nowrap">{i.margin}</td>
                      <td>
                        {i.ruleId ? (
                          <button type="button" className="copyid" onClick={() => onOpenRule(i.ruleId!)} aria-label={`Open ${i.ruleId}`}>
                            {i.ruleId}
                          </button>
                        ) : null}
                      </td>
                      <td className="text-right">
                        <Badge tone={RESULT[i.result][1]}>{RESULT[i.result][0]}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 text-xs text-sub">
              Tripped means the value crossed the rule&apos;s limit. Read means Prior used it for sizing or shadow testing only.
            </p>
          </div>

          <div className="mt-[22px] grid grid-cols-2 gap-6 max-[1100px]:grid-cols-1">
            <div>
              <p className="lab mb-1.5">Outcome</p>
              {detail.outcome.map((o) => (
                <Kv key={o.label} label={<span className="text-sub">{o.label === "Decision edge" ? <Term k="excess">Excess vs SOL</Term> : o.label}</span>}>
                  <span className={`font-mono text-xs ${o.tone === "down" ? "text-loss" : o.tone === "up" ? "text-win" : ""}`}>{o.value}</span>
                </Kv>
              ))}
              {detail.netPnlUsd != null ? (
                <Kv label={<span className="text-sub">P&amp;L after fees</span>}>
                  <span
                    className={`font-mono text-xs ${detail.netPnlUsd >= 0 ? "text-win" : "text-loss"}`}
                    title={`${usd(detail.pnlUsd ?? 0, { sign: true })} realised minus ${usd(detail.feesUsd ?? 0)} in execution fees`}
                  >
                    {usd(detail.netPnlUsd, { sign: true })}
                  </span>
                </Kv>
              ) : null}
              <div className="mt-3">
                <p className="lab mb-1.5">Snapshot</p>
                {detail.snapshot.map((s) => (
                  <Kv key={s.label} label={<span className="text-sub">{s.label}</span>}>
                    <span className="inline-flex items-center gap-1.5">
                      {s.venue ? <VenueLogo venue="jupiter" /> : null}
                      <span className="font-mono text-xs">{s.value}</span>
                    </span>
                  </Kv>
                ))}
              </div>
              {detail.proof ? (
                <div className="mt-3">
                  <p className="lab mb-1.5">Execution</p>
                  <TxProof proof={detail.proof} />
                </div>
              ) : null}
              {detail.executionQuality ? (
                <div className="mt-3">
                  <p className="lab mb-1.5">Execution quality</p>
                  <ExecutionQualityBlock quality={detail.executionQuality} />
                </div>
              ) : null}
            </div>
            <div>
              <p className="lab mb-1.5">Similar past cases</p>
              {!detail.nearest.length ? (
                <p className="text-sub">
                  No case in memory looks like this. That is a coverage gap: there is no settled precedent to check this decision against, so the agent reasoned from rules alone.
                </p>
              ) : null}
              {detail.nearest.map((n) => (
                <button
                  key={n.caseId}
                  type="button"
                  onClick={() => onOpenCase(n.caseId)}
                  className="flex min-h-11 w-full items-center gap-2.5 border-b border-ln text-left transition-colors hover:bg-soft"
                >
                  <Coin coin={n.coin} />
                  <span className="min-w-0 flex-1">
                    <span className="text-ink">
                      {n.decision === "Skip" ? "Skipped" : n.decision === "Sized down" ? "Bought less" : "Bought"} ${n.token}
                    </span>
                    <small className="block text-xs leading-4 text-sub">
                      {dev ? <span className="font-mono">{n.caseId} · </span> : null}
                      {Math.round(n.similarity * 100)}% alike · {n.settled}
                    </small>
                  </span>
                  <span className="font-mono text-xs text-ink">{n.excess}</span>
                  <Badge tone={OUTCOME_TONE[n.outcome] ?? "neutral"}>{n.outcome}</Badge>
                </button>
              ))}
              <p className="mt-1.5 text-xs text-sub">The closest settled trades by snapshot. Prior weighs them alongside the rules.</p>
              <p className="lab mt-4 mb-1.5">What Prior recalled</p>
              {!detail.recalled.length ? <p className="text-sub">Memory held no rule for this agent at the decision&apos;s cutoff.</p> : null}
              {detail.recalled.map((r) => (
                <div key={r.id} className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
                  <button type="button" className="copyid" onClick={() => onOpenRule(r.id)} aria-label={`Open ${r.id}`}>
                    {r.id}
                  </button>
                  <span className="min-w-0 truncate text-ink">{r.text}</span>
                  <span className="ml-auto">{r.result === "Matched" ? <Badge tone="win">Matched</Badge> : <Badge>Did not fire</Badge>}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-[22px]">
            <ReplayLog detail={detail} runId={runId} busy={rerun} onOpenRule={onOpenRule} onOpenCase={onOpenCase} />
          </div>
          <div className="mt-3 px-0.5" aria-live="polite">
            {rerun ? (
              <p className="m-0 flex min-h-10 items-center gap-2 text-sub">
                <span className="spin" />
                Replaying with only what was known at the cutoff…
              </p>
            ) : (
              <>
                {dev ? (
                  <div className="cli mb-2.5">
                    <code>{detail.replay.command}</code>
                    <CopyButton text={detail.replay.command} />
                  </div>
                ) : null}
                <div className="mb-2.5 flex gap-2">
                  <button
                    type="button"
                    className={`btn ${writes ? "" : "hidden"}`}
                    disabled={guest}
                    title={guest ? "Sign in to do this" : undefined}
                    onClick={() => {
                      setRerun(true);
                      setRunId((n) => n + 1);
                      if (isLive)
                        void mutate(resourceKey.replay(detail.id))
                          .then(() => mutate((key) => typeof key === "string" && key.startsWith(`case|${detail.id}|`)))
                          .finally(() => setRerun(false));
                      else setTimeout(() => setRerun(false), 600);
                    }}
                  >
                    Run replay again
                  </button>
                </div>
              </>
            )}
          </div>
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-ln pt-3.5">
            {share.error ? (
              <p role="alert" className="mr-auto max-w-[46ch] text-xs text-loss">
                {share.error}
              </p>
            ) : share.url ? (
              <p role="status" className="mr-auto max-w-[46ch] truncate font-mono text-xs text-sub" title={share.url}>
                Read-only link copied
              </p>
            ) : null}
            {isLive ? (
              <button
                type="button"
                className="btn"
                disabled={share.busy}
                title="A signed, 7-day link anyone can open. Only the case you choose is shared."
                onClick={async () => {
                  setShare({ busy: true });
                  const res = await createCaseShareLink(detail.id);
                  if (!res.ok) return setShare({ error: res.error });
                  await copyText(res.url);
                  setShare({ url: res.url });
                  track("case_shared", { case_id: detail.id, mode: "live" });
                }}
              >
                <Icon name="export" size={14} />
                {share.busy ? "Making link…" : "Share read-only"}
              </button>
            ) : null}
            {detail.review ? (
              <button
                type="button"
                className="btn btn-ink"
                title={isReviewed ? "Saved in this browser" : "Saved in this browser; the API has no review route yet"}
                onClick={() => {
                  setReviewed((r) => {
                    const next = { ...r, [detail.id]: true };
                    writeReviews(next);
                    return next;
                  });
                  track("review_marked", { case_id: detail.id, mode: isLive ? "live" : "sample" });
                }}
              >
                {isReviewed ? (
                  <>
                    <Icon name="check" size={14} />
                    Reviewed here
                  </>
                ) : (
                  "Mark reviewed"
                )}
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </SlideOver>
  );
}

function RuleList({
  label,
  rules,
  onOpenRule,
}: {
  label: string;
  rules: CaseDetail["audit"]["visible"];
  onOpenRule: (id: string) => void;
}) {
  return (
    <div>
      <p className="lab mb-1.5">
        {label} <span className="font-mono normal-case tracking-normal">{rules.length}</span>
      </p>
      {!rules.length ? <p className="text-sub">None.</p> : null}
      {rules.map((rule) => (
        <div key={rule.id} className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
          <button type="button" className="copyid font-mono" onClick={() => onOpenRule(rule.handle || rule.id)} aria-label={`Open ${rule.handle || rule.id}`}>
            {rule.handle || rule.id}
          </button>
          <span className="min-w-0 flex-1 truncate text-ink">{rule.text || rule.kind}</span>
          <span className="font-mono text-xs text-sub">{watLong(rule.knownAt)}</span>
        </div>
      ))}
    </div>
  );
}

/** The stored replay audit. Green is a pass, red is a fail. The browser does not recompute it. */
function AuditHero({ detail, onOpenRule }: { detail: CaseDetail; onOpenRule: (id: string) => void }) {
  const state = detail.audit.state;
  const passed = state === "passed";
  const failed = state === "failed";
  const tone = passed ? "text-win" : failed ? "text-loss" : "text-sub";
  const word = passed ? "Passed" : failed ? "Failed" : "Not run";
  return (
    <section aria-label="Replay audit" className="rounded-[10px] border border-ln px-3.5 py-3">
      <p className="lab mb-1.5">Replay audit</p>
      <p className={`text-[15px] leading-[22px] font-medium tracking-[-0.2px] ${tone}`}>
        {word}
        {detail.audit.cutoff ? <span className="font-mono text-xs font-normal text-sub"> · cutoff {watLong(detail.audit.cutoff)}</span> : null}
      </p>
      <p className="mt-1 text-tx">{detail.audit.line}</p>
      <dl className="mt-3 grid grid-cols-3 gap-3 max-[640px]:grid-cols-1">
        <div>
          <dt className="lab">Cutoff</dt>
          <dd className="mt-1 font-mono text-xs text-ink">{detail.audit.cutoff ? watLong(detail.audit.cutoff) : "—"}</dd>
        </div>
        <div>
          <dt className="lab">Objects touched</dt>
          <dd className="mt-1 font-mono text-xs text-ink">{detail.audit.objectsTouched ?? "—"}</dd>
        </div>
        <div>
          <dt className="lab">max known_at</dt>
          <dd className="mt-1 font-mono text-xs text-ink">{detail.audit.maxKnownAt ? watLong(detail.audit.maxKnownAt) : "—"}</dd>
        </div>
      </dl>
      <div className="mt-3 grid grid-cols-2 gap-6 max-[640px]:grid-cols-1">
        <RuleList label="Visible at cutoff" rules={detail.audit.visible} onOpenRule={onOpenRule} />
        <RuleList label="Excluded as future" rules={detail.audit.excluded} onOpenRule={onOpenRule} />
      </div>
    </section>
  );
}

/** The market the snapshot held at decision time. A fact it never carried is a dash, never a guess. */
function marketValue(f: MarketFact): string {
  if (!f.present || f.value == null) return "—";
  if (f.unit === "usd") return money(f.value, { digits: Math.abs(f.value) < 1 && f.value !== 0 ? 4 : 2 });
  if (f.unit === "minutes") return f.value < 120 ? `${Math.round(f.value)} min` : `${(f.value / 60).toFixed(1)} h`;
  return count(Math.round(f.value));
}

/** The market at decision: every fact with the source it came from and when it was read. */
function MarketAtDecision({ market }: { market: MarketAtDecision }) {
  return (
    <section aria-label="Market at decision" className="mt-3 rounded-[10px] border border-ln px-3.5 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="lab">Market at decision</p>
        <p className="font-mono text-xs text-sub">snapshot seen {watLong(market.seenAt)}</p>
      </div>
      {market.facts.length ? (
        <dl className="mt-3 grid grid-cols-3 gap-x-6 gap-y-3 max-[640px]:grid-cols-1">
          {market.facts.map((f) => (
            <div key={f.key}>
              <dt className="lab">{f.label}</dt>
              <dd className="mt-1 font-mono text-[13px] text-ink">
                {f.present ? marketValue(f) : <span className="text-sub">— not read</span>}
              </dd>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-sub">
                <span className="kchip">{f.source}</span>
                {f.present && f.knownAt ? <span>{watLong(f.knownAt)}</span> : null}
              </p>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-1.5 text-tx">The API served this case without market rows. Nothing here is filled in.</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-ln pt-3">
        <span className="lab mr-1">Regime</span>
        {market.regimeTags.length ? (
          <>
            {market.regimeTags.map((tag) => (
              <span key={tag} className="chip">
                {tag}
              </span>
            ))}
            {market.regimeDerived ? <span className="text-xs text-sub">derived from these facts</span> : null}
          </>
        ) : (
          <span className="text-xs text-sub">No regime tag from the facts this snapshot read.</span>
        )}
      </div>
    </section>
  );
}

export const OUTCOME_TONE: Record<string, BadgeTone> = {
  Win: "win",
  Loss: "loss",
  Flat: "neutral",
  "Dump avoided": "miss",
  "Runner missed": "miss",
  "Checking back": "check",
};
