"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Gate } from "@/components/data/screen-state";
import { VIRTUALIZE_OVER, VirtualRows } from "@/components/data/virtual-rows";
import { priorClient } from "@/lib/api/client";
import { isLive } from "@/lib/api/config";
import { casesCsv, csvFilename } from "@/lib/csv";
import { track } from "@/lib/telemetry";
import { copyText } from "@/components/ui/copy";
import { TxCell } from "./tx-proof";
import { CASE_SORTS, DEFAULT_CASE_SORT, type CaseSort } from "@/lib/api/resources";
import { watLong } from "@/lib/time";
import { Badge } from "@/components/ui/badge";
import { Coin } from "@/components/ui/coin";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { LinkRow, Table } from "@/components/ui/table";
import { usd } from "@/lib/format";
import { useCasesList, type CasesPage } from "@/lib/hooks/data";
import { useDebounced } from "@/lib/hooks/use-debounced";
import { useConsole } from "@/lib/state/console-context";
import type { Case } from "@/lib/types";
import { OUTCOME_TONE } from "./case-panel";
import { Dropdown } from "./dropdown";
import { useDismiss } from "./use-dismiss";

function RowMenu({ c, onOpen }: { c: Case; onOpen: () => void }) {
  const { writes } = useConsole();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  /** Replays the case on the API, then opens the panel where the audit can be read in full. */
  const replay = async () => {
    if (!isLive) return (close(), onOpen());
    setBusy(true);
    try {
      await priorClient(`/v1/cases/${encodeURIComponent(c.id)}/replay`, { method: "POST", body: {} });
      track("replay_run", { case_id: c.id, mode: "live" });
    } catch {
      // The panel still opens and shows the replay it could read; nothing is claimed here.
    }
    setBusy(false);
    close();
    onOpen();
  };

  const copyLink = async () => {
    await copyText(`${window.location.origin}/console/cases?case=${encodeURIComponent(c.id)}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="more" aria-label={`Actions for $${c.token}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="dots" />
      </button>
      {open ? (
        <div role="menu" className="pop top-full right-0 min-w-[170px]">
          <button type="button" role="menuitem" className="mi" onClick={() => (close(), onOpen())}>
            Open case
          </button>
          {writes ? (
          <button type="button" role="menuitem" className="mi" onClick={() => void replay()} disabled={busy}>
            {busy ? "Replaying…" : "Replay audit"}
          </button>
          ) : null}
          <button type="button" role="menuitem" className="mi" onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy case link"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The sort menu. Every order is the API's own (sort= on GET /v1/cases). */
const SORT_LABELS: Record<CaseSort, string> = {
  decided_at_desc: "Newest first",
  decided_at_asc: "Oldest first",
  pnl_desc: "Best P&L",
  pnl_asc: "Worst P&L",
  excess_desc: "Best vs SOL",
  excess_asc: "Worst vs SOL",
};

/** Cases: one server-sorted, server-searched page at a time, with the API's row total in the footer. */
export function Cases() {
  const [sort, setSort] = useState<CaseSort>(DEFAULT_CASE_SORT);
  const [typed, setTyped] = useState("");
  const { openPanel } = useConsole();
  const q = useDebounced(typed);
  const r = useCasesList(sort, q);
  // A copied case link opens that case: `/console/cases?case=case_...`. Read from the URL rather than
  // useSearchParams so the table stays a plain client component.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("case");
    if (id) openPanel("case", id);
  }, [openPanel]);
  return (
    <Gate r={r} title="Cases">
      {(page) => <CasesView page={page} sort={sort} onSort={setSort} q={typed} onQuery={setTyped} hasMore={r.hasMore} onLoadMore={r.loadMore} error={r.error} onRetry={r.retry} />}
    </Gate>
  );
}

function CasesView({
  page,
  sort,
  onSort,
  q,
  onQuery,
  hasMore,
  onLoadMore,
  error,
  onRetry,
}: {
  page: CasesPage;
  sort: CaseSort;
  onSort: (s: CaseSort) => void;
  q: string;
  onQuery: (q: string) => void;
  hasMore: boolean;
  onLoadMore: () => void;
  /** A failed page fetch: shown beside the rows already loaded, never in place of them. */
  error: string | null;
  onRetry?: () => void;
}) {
  const { openPanel, subject } = useConsole();
  const scroller = useRef<HTMLDivElement>(null);

  /** The rows on screen, not an unloaded server page: the footer's count is what the file holds. */
  const onExport = (rows: Case[]) => {
    const blob = new Blob([casesCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename("prior-cases");
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    track("csv_exported", { rows: rows.length, mode: isLive ? "live" : "sample" });
  };

  // The API owns the search and the order; this only narrows the loaded rows to the console's subject filter.
  const list = useMemo(() => (subject ? page.rows.filter((c) => c.subject === subject) : page.rows), [page.rows, subject]);
  const rev = list.filter((c) => c.needsReview).length;
  const net = list.reduce((a, c) => a + (c.counterfactual || c.pnlUsd == null ? 0 : c.pnlUsd), 0);
  const allLoaded = !hasMore && !subject;
  const total = page.total;

  return (
    <div className="-mx-2 -mt-2 -mb-6 flex h-[calc(100%+32px)] min-h-0 flex-col">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="btn cursor-default" title="Every case the key reads, matching the search">
          All cases
        </span>
        <Dropdown<CaseSort> menuLabel="Sort cases" label={<><Icon name="sort" size={14} /> {SORT_LABELS[sort]}</>} value={sort} onChange={onSort} options={CASE_SORTS.map((id) => ({ id, label: SORT_LABELS[id] }))} />
        <label className="field ml-auto">
          <Icon name="search" size={14} />
          <input value={q} onChange={(e) => onQuery(e.target.value)} placeholder="Search id, token, subject…" aria-label="Search cases" />
        </label>
        <button type="button" className="btn btn-ink" title="Download the rows loaded so far as CSV" onClick={() => onExport(list)}>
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
                <th title="On-chain transaction, or how the trade ran when nothing went on chain">Tx</th>
                <th>Seen at</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody className={list.length > VIRTUALIZE_OVER ? "" : "stagger"}>
              <VirtualRows rows={list} scrollRef={scroller} rowHeight={52} cols={8} render={(c) => (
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
                    <TxCell proof={c.proof} />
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
          <EmptyState title="No cases match">
            {q
              ? "Clear the search, or sort by another column."
              : subject
                ? `No loaded case belongs to ${subject}. The API has no subject filter, so clear the subject filter to see the rest.`
                : hasMore
                  ? "Nothing on this page. Load more to reach the rest."
                  : "This key has no cases yet."}
          </EmptyState>
        )}
      </div>
      <div className="flex h-10 flex-none items-center gap-1.5 border-t border-ln text-sub">
        <span className="m text-ink" title={total == null ? "The API did not send a row total" : undefined}>
          {list.length} of {total ?? list.length} cases
        </span>{" "}
        ·
        <span
          className={`m ${net < 0 ? "text-loss" : "text-win"}`}
          title={`Realised only; counterfactuals excluded; execution fees are shown per case, not netted here. ${allLoaded ? "All rows loaded." : "Rows loaded so far; the totals row is not loaded yet."}`}
        >
          {usd(net, { sign: true })} net realised, before fees{allLoaded ? "" : " (loaded)"}
        </span>{" "}
        ·
        <span className="m text-review" title={allLoaded ? undefined : "On the rows loaded so far"}>
          {rev} {rev === 1 ? "needs" : "need"} review
        </span>
        {error ? (
          <span className="m max-w-[40%] truncate text-loss" title={error}>
            {error}
          </span>
        ) : null}
        {hasMore ? (
          <button type="button" className={error ? "btn" : "btn ml-auto"} onClick={onLoadMore}>
            Load more
          </button>
        ) : null}
        {error && onRetry ? (
          <button type="button" className="btn ml-auto" onClick={onRetry}>
            Retry
          </button>
        ) : null}
      </div>
    </div>
  );
}
