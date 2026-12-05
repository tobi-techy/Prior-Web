"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Gate } from "@/components/data/screen-state";
import { VIRTUALIZE_OVER, VirtualRows } from "@/components/data/virtual-rows";
import { isLive } from "@/lib/api/config";
import { watLong } from "@/lib/time";
import { Badge } from "@/components/ui/badge";
import { SampleChip } from "@/components/ui/chip";
import { Coin } from "@/components/ui/coin";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { LinkRow, Table } from "@/components/ui/table";
import { usd } from "@/lib/format";
import { useCases } from "@/lib/hooks/data";
import { useConsole } from "@/lib/state/console-context";
import type { Case } from "@/lib/types";
import { OUTCOME_TONE } from "./case-panel";
import { useDismiss } from "./use-dismiss";

function RowMenu({ c, onOpen }: { c: Case; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="more" aria-label={`Actions for $${c.token}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="dots" />
      </button>
      {open ? (
        <div role="menu" className="pop top-full right-0 min-w-[150px]">
          <button type="button" role="menuitem" className="mi" onClick={() => (close(), onOpen())}>
            Open
          </button>
          <button type="button" role="menuitem" className="mi" onClick={() => (close(), onOpen())}>
            Replay
          </button>
          <button type="button" role="menuitem" className="mi" onClick={close}>
            Dispute
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Cases: every decision, with the review dot kept separate from the outcome. Footer totals come from the rows. */
export function Cases() {
  const r = useCases();
  return <Gate r={r} title="Cases">{(data) => <CasesView data={data} isSample={r.isSample} />}</Gate>;
}

function CasesView({ data, isSample }: { data: Case[]; isSample: boolean }) {
  const { openPanel, asOf, subject } = useConsole();
  const scroller = useRef<HTMLDivElement>(null);
  const [review, setReview] = useState(false);
  const [q, setQ] = useState("");

  const scoped = useMemo(
    // Live data is already sliced at as_of by the API; the sample is filtered here.
    () => data.filter((c) => (isLive || !asOf || c.decidedAt.slice(0, 16) <= asOf) && (!subject || c.subject === subject)),
    [data, asOf, subject],
  );
  const list = scoped.filter((c) => (!review || c.needsReview) && (!q || c.token.toLowerCase().includes(q.toLowerCase().replace("$", ""))));
  const rev = list.filter((c) => c.needsReview).length;
  const net = list.reduce((a, c) => a + (c.counterfactual || c.pnlUsd == null ? 0 : c.pnlUsd), 0);

  return (
    <div className="-mx-2 -mt-2 -mb-6 flex h-[calc(100%+32px)] min-h-0 flex-col">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn">
          All cases <Icon name="down" size={14} />
        </button>
        <span className="btngrp">
          <button type="button" className="btn">
            <Icon name="sort" size={14} />
            Sort
          </button>
          <button type="button" className="btn">
            <Icon name="filter" size={14} />
            Filter
          </button>
        </span>
        <button type="button" className="tog is-review" aria-pressed={review} onClick={() => setReview((r) => !r)}>
          <i />
          Needs review only
        </button>
        <SampleChip show={isSample} />
        <label className="field ml-auto">
          <Icon name="search" size={14} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search token…" aria-label="Search token" />
        </label>
        <button type="button" className="btn btn-ink">
          <Icon name="export" size={14} />
          Export
        </button>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto">
        {list.length ? (
          <Table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Decision</th>
                <th>Outcome</th>
                <th>P&amp;L</th>
                <th>Size</th>
                <th>Seen at</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody className={list.length > VIRTUALIZE_OVER ? "" : "stagger"}>
              <VirtualRows rows={list} scrollRef={scroller} rowHeight={52} cols={7} render={(c) => (
                <LinkRow key={c.id} onOpen={() => openPanel("case", c.id)} aria-label={`Open $${c.token} case`}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      {c.needsReview ? <span className="rdot -mr-1" role="img" aria-label="Needs review" title="Needs review" /> : <span className="rdot invisible -mr-1" />}
                      <Coin coin={c.coin} />
                      <div>
                        <b className="block leading-[18px] font-medium text-ink">${c.token}</b>
                        <small className="block text-xs leading-4 text-sub">
                          {[c.subject, c.strategy].filter(Boolean).join(" · ")}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>{c.decision}</td>
                  <td>
                    <Badge tone={OUTCOME_TONE[c.outcome]}>{c.outcome}</Badge>
                  </td>
                  <td>
                    {c.pnlUsd == null ? (
                      <span className="text-sub">—</span>
                    ) : c.counterfactual ? (
                      <span className="m text-sub" title="Counterfactual, not in net">
                        {usd(c.pnlUsd, { sign: true })} {c.outcome === "Dump avoided" ? "avoided" : "missed"}
                      </span>
                    ) : (
                      <span className={`m ${c.pnlUsd >= 0 ? "text-win" : "text-loss"}`}>{usd(c.pnlUsd, { sign: true })}</span>
                    )}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 [&>svg]:text-sub">
                      <Icon name="coins" size={14} />
                      <span className="m">{c.sizeUsd ? `$${c.sizeUsd}` : "—"}</span>
                    </span>
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 [&>svg]:text-sub" title={isLive ? watLong(c.decidedAt) : `${c.decidedAt.slice(8, 10)} Dec ${c.seenAt} WAT`}>
                      <Icon name="clock" size={14} />
                      <span className="m">{c.seenAt}</span>
                    </span>
                  </td>
                  <td>
                    <RowMenu c={c} onOpen={() => openPanel("case", c.id)} />
                  </td>
                </LinkRow>
              )} />
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No cases match">Clear the search or the review filter.</EmptyState>
        )}
      </div>
      <div className="flex h-10 flex-none items-center gap-1.5 border-t border-ln text-sub">
        <span className="m text-ink">{list.length === data.length ? list.length : `${list.length} of ${data.length}`} cases</span> ·
        <span className={`m ${net < 0 ? "text-loss" : "text-win"}`} title="Realised only; counterfactuals excluded">
          {usd(net, { sign: true })} net realised
        </span>{" "}
        ·
        <span className="m text-review">
          {rev} {rev === 1 ? "needs" : "need"} review
        </span>
      </div>
    </div>
  );
}
