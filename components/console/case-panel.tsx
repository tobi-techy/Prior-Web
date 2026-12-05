"use client";

import { useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { CopyButton, CopyId } from "@/components/ui/copy-id";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Tabs } from "@/components/ui/tabs";
import { VenueLogo } from "@/components/ui/coin";
import { API_SNIPPETS } from "@/lib/data/api-snippets";
import type { CaseDetail } from "@/lib/types";
import { Timeline } from "./timeline";

type Tab = "overview" | "json" | "api";

function Kv({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
      {label}
      <span className="ml-auto text-ink">{children}</span>
    </div>
  );
}

/** Case slide-over: snapshot, what Prior recalled, outcome, review reason and the replay audit. */
export function CasePanel({ detail, open, onClose, onPrev, onNext }: { detail: CaseDetail | null; open: boolean; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});
  const [override, setOverride] = useState<Record<string, "retire" | "keep">>({});
  const [rerun, setRerun] = useState(false);
  if (!detail) return <SlideOver open={false} onClose={onClose} title="">{null}</SlideOver>;
  const isReviewed = reviewed[detail.id];
  const ovr = override[detail.id];
  const snip = detail.id === "case_8f3a21" ? API_SNIPPETS.case! : (API_SNIPPETS.case!.map((s) => s.replaceAll("case_8f3a21", detail.id)) as [string, string, string]);

  return (
    <SlideOver
      open={open}
      onClose={() => (setTab("overview"), onClose())}
      onPrev={onPrev}
      onNext={onNext}
      title={detail.title}
      meta={
        <>
          <CopyId id={detail.id} />
          {detail.review ? isReviewed ? <Badge tone="win">Reviewed</Badge> : <Badge tone="review">Needs review</Badge> : <Badge>Settled</Badge>}
        </>
      }
      tabs={
        <Tabs<Tab>
          label="Case view"
          value={tab}
          onChange={setTab}
          items={[
            { id: "overview", label: "Overview" },
            { id: "json", label: "JSON" },
            { id: "api", label: "API" },
          ]}
        />
      }
    >
      {tab === "json" ? <CodeBlock label="Case object" code={JSON.stringify(detail.json, null, 2)} /> : null}
      {tab === "api" ? (
        <div className="flex flex-col gap-3">
          {["cURL", "Python", "CLI"].map((l, i) => (
            <CodeBlock key={l} label={l} code={snip[i]!} />
          ))}
        </div>
      ) : null}
      {tab === "overview" ? (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-6 max-[1100px]:grid-cols-1">
            <div>
              <div className="mb-[22px]">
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
              <div className="mb-[22px]">
                <p className="lab mb-1.5">What Prior recalled</p>
                {detail.recalled.map((r) => (
                  <div key={r.id} className="flex min-h-[34px] items-center gap-2.5 border-b border-ln">
                    <CopyId id={r.id} />
                    <span className="text-ink">{r.text}</span>
                    <span className="ml-auto">{r.result === "Matched" ? <Badge tone="win">Matched</Badge> : <Badge>Did not fire</Badge>}</span>
                  </div>
                ))}
                <Kv label={<span className="text-sub">Similar cases</span>}>
                  <span className="font-mono text-xs">{detail.similarCases}</span>
                </Kv>
              </div>
              <div className="mb-[22px]">
                <p className="lab mb-1.5">Outcome</p>
                {detail.outcome.map((o) => (
                  <Kv key={o.label} label={<span className="text-sub">{o.label}</span>}>
                    <span className={`font-mono text-xs ${o.tone === "down" ? "text-loss" : o.tone === "up" ? "text-win" : ""}`}>{o.value}</span>
                  </Kv>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {detail.review ? (
                <div className="rounded-[10px] bg-review-bg px-3.5 py-3 text-ink">
                  <p className="lab mb-1.5 text-review">Why it needs review</p>
                  <p>{detail.review.reason}</p>
                  {ovr ? (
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
              ) : (
                <p className="text-sub">Settled with no open questions. Replay reruns this decision with only what was known then.</p>
              )}
            </div>
          </div>
          <div className="mt-1 flex justify-end gap-2 border-t border-ln pt-3.5">
            <button type="button" className="btn">
              Promote to rule
            </button>
            {detail.review ? (
              <button type="button" className="btn btn-ink" onClick={() => setReviewed((r) => ({ ...r, [detail.id]: true }))}>
                {isReviewed ? (
                  <>
                    <Icon name="check" size={14} />
                    Reviewed
                  </>
                ) : (
                  "Mark reviewed"
                )}
              </button>
            ) : null}
          </div>
          <div className="mt-4 rounded-[10px] border border-ln px-3.5 py-3" aria-live="polite">
            {rerun ? (
              <p className="m-0 flex min-h-10 items-center gap-2 text-sub">
                <span className="spin" />
                Replaying with only what was known at the cutoff…
              </p>
            ) : (
              <>
                <p className="mb-3 flex gap-2 font-medium text-ink">
                  <Icon name="check" className="mt-0.5 text-win" />
                  {detail.replay.headline}
                </p>
                <Timeline cut={detail.replay.cutoffPct} ticks={detail.replay.ticks} />
                <dl className="mb-3.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 font-mono text-xs leading-4">
                  {detail.replay.facts.map((f) => (
                    <div key={f.label} className="contents">
                      <dt className="tracking-[0.04em] text-sub uppercase">{f.label}</dt>
                      <dd className="text-right text-ink">
                        {f.value}
                        {f.note ? <small className="block text-sub">{f.note}</small> : null}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mb-2.5 flex gap-2">
                  <button type="button" className="btn" onClick={() => (setRerun(true), setTimeout(() => setRerun(false), 600))}>
                    Run replay again
                  </button>
                  <button type="button" className="btn">
                    Dispute
                  </button>
                </div>
                <div className="cli">
                  <code>{detail.replay.command}</code>
                  <CopyButton text={detail.replay.command} />
                </div>
              </>
            )}
          </div>
        </>
      ) : null}
    </SlideOver>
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
