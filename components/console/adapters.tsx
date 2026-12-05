"use client";

/* eslint-disable @next/next/no-img-element -- venue logos */
import { useState } from "react";
import { OpBadge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/ui/code-block";
import { useVenues } from "@/lib/hooks/data";
import type { VenueStatus } from "@/lib/types";
import { Page, PageHeader } from "./page-header";

const TONE: Record<VenueStatus, "" | "g" | "b" | "a"> = { Connected: "g", Available: "", "In review": "b", Coming: "", Planned: "" };

/** Adapters: where Prior gets fills and signals, and how the agent reaches it. */
export function Adapters() {
  const { data, isSample, preview } = useVenues();
  const [sel, setSel] = useState(data[0]?.id ?? "");
  const v = data.find((x) => x.id === sel);
  return (
    <Page>
      <PageHeader title="Adapters" sub="Where Prior gets fills and signals, and how your agent reaches it." sample={isSample} preview={preview} />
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
