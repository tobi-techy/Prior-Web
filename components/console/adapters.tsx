"use client";

/* eslint-disable @next/next/no-img-element -- venue logos */
import { useState } from "react";
import { Gate } from "@/components/data/screen-state";
import { OpBadge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { OpTable } from "@/components/ui/table";
import { isLive } from "@/lib/api/config";
import { usePriceSources, useVenues } from "@/lib/hooks/data";
import { watLong } from "@/lib/time";
import type { PriceSource, VenueStatus } from "@/lib/types";
import { Page, PageHeader } from "./page-header";

const TONE: Record<VenueStatus, "" | "g" | "b" | "a"> = { Connected: "g", Available: "", "In review": "b", Coming: "", Planned: "" };
const n = (v: number) => v.toLocaleString("en-US");
const when = (v: string | null) => (v == null ? "never" : /^\d{4}-\d\d-\d\dT/.test(v) ? watLong(v) : v);

/** Adapters. Live: the price sources the check-backs actually read (GET /v1/adapters). Sample: the venue catalogue. */
export function Adapters() {
  if (isLive) return <LiveAdapters />;
  return <SampleAdapters />;
}

function LiveAdapters() {
  const r = usePriceSources();
  return <Gate r={r} title="Adapters">{(rows) => <PriceSources rows={rows} />}</Gate>;
}

function PriceSources({ rows }: { rows: PriceSource[] }) {
  const readings = rows.reduce((a, s) => a + s.readings, 0);
  const failed = rows.reduce((a, s) => a + s.failed, 0);
  const lead = rows.length
    ? `Check-backs read prices from ${rows.length} source${rows.length === 1 ? "" : "s"}. ${n(failed)} of ${n(readings)} readings failed.`
    : "No check-back has read a price yet.";
  return (
    <Page>
      <PageHeader title="Adapters" sub={lead} />
      {rows.length ? (
        <OpTable>
          <thead>
            <tr>
              <th>Source</th>
              <th className="n">Feeds</th>
              <th className="n">Readings</th>
              <th className="n">Failed</th>
              <th>Last read</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.host}>
                <td>
                  <span className="font-mono text-xs text-ink">{s.host}</span>
                </td>
                <td className="n">{n(s.feeds)}</td>
                <td className="n">{n(s.readings)}</td>
                <td className={`n ${s.failed ? "text-warn" : ""}`}>{s.failed ? `${n(s.failed)} (${((s.failed / Math.max(s.readings, 1)) * 100).toFixed(1)}%)` : "0"}</td>
                <td className="font-mono text-xs">{when(s.lastSync)}</td>
              </tr>
            ))}
          </tbody>
        </OpTable>
      ) : (
        <div className="card px-6 py-10 text-center">
          <p className="h">No price source yet</p>
          <p className="text-sub">A source appears here after the first check-back reads a price for one of your cases.</p>
        </div>
      )}
      <p className="mt-3 text-xs text-sub">
        Execution venues are not tracked by the API yet, so none are listed here. Read from <span className="font-mono">GET /v1/adapters</span>.
      </p>
    </Page>
  );
}

function SampleAdapters() {
  const { data } = useVenues();
  const [sel, setSel] = useState(data[0]?.id ?? "");
  const v = data.find((x) => x.id === sel);
  return (
    <Page>
      <PageHeader title="Adapters" sub="Where Prior gets fills and signals, and how your agent reaches it." />
      <div className="grid grid-cols-3 gap-4 max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
        {data.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={a.id === sel}
            onClick={() => setSel(a.id)}
            className={`flex min-h-[150px] flex-col gap-2.5 rounded-[10px] border bg-surface p-4 text-left text-tx hover:border-sub ${a.id === sel ? "border-ink" : "border-ln"}`}
          >
            <span className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center overflow-hidden rounded-md border border-ln font-mono text-xs font-medium text-ink">
                {a.logo ? <img src={a.logo} alt="" className="size-full object-cover" /> : a.glyph}
              </span>
              <b className="text-sm font-medium text-ink">{a.name}</b>
            </span>
            <p className="text-xs leading-[18px] text-sub">{a.description}</p>
            <span className="mt-auto flex items-center justify-between font-mono text-xs text-sub">
              <OpBadge tone={TONE[a.status]}>{a.status}</OpBadge>
              {a.meta}
            </span>
          </button>
        ))}
      </div>
      {v ? (
        <section className="card mt-6">
          <div className="card-hd">
            <span className="card-t">{v.name}</span>
            <OpBadge tone={TONE[v.status]}>{v.status}</OpBadge>
          </div>
          <div className="flex flex-col gap-4 p-4">
            <p className="text-sub">{v.description}</p>
            {v.config ? (
              <>
                <p className="lab">Config</p>
                <CodeBlock label="prior.yaml" code={v.config} />
                <div className="flex gap-2">
                  <button type="button" className="btn btn-ink">
                    Test connection
                  </button>
                  <button type="button" className="btn">
                    Disconnect
                  </button>
                </div>
              </>
            ) : (
              <div>
                <button type="button" className="btn btn-ink" disabled={v.status !== "Available"}>
                  {v.status === "Available" ? `Connect ${v.name}` : v.meta}
                </button>
              </div>
            )}
          </div>
        </section>
      ) : null}
    </Page>
  );
}
