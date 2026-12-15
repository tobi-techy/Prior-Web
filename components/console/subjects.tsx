"use client";

import { useState, type CSSProperties } from "react";
import { Gate } from "@/components/data/screen-state";
import { isLive } from "@/lib/api/config";
import { OpBadge } from "@/components/ui/badge";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { SlideOver } from "@/components/ui/slide-over";
import { Stat, StatStrip } from "@/components/ui/stat";
import { LinkRow, OpTable } from "@/components/ui/table";
import { useSubjects } from "@/lib/hooks/data";
import type { Subject } from "@/lib/types";
import { Page, PageHeader } from "./page-header";

const TONE = { Learning: "g", "Needs review": "p", "Checking back": "b", "Cold start": "" } as const;
const pctSigned = (v: number | null) => (v == null ? "—" : `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}%`);

/** Subjects: each wallet or strategy keeps its own memory. */
export function Subjects() {
  const r = useSubjects();
  return <Gate r={r} title="Subjects">{(data) => <SubjectsView data={data} />}</Gate>;
}

function SubjectsView({ data }: { data: Subject[] }) {
  const [sel, setSel] = useState<Subject | null>(null);
  const cold = data.filter((s) => s.state === "Cold start").length;
  const personal = new Set(data.flatMap((s) => s.personalRules)).size;
  const best = [...data].sort((a, b) => b.winRate - a.winRate)[0];
  return (
    <Page>
      <PageHeader title="Subjects" sub="Each wallet or strategy your agent trades for keeps its own memory.">
        {isLive ? null : (
          <button type="button" className="btn btn-ink">
            Add subject
          </button>
        )}
      </PageHeader>
      <StatStrip label="Subjects at a glance" className="mb-4">
        <Stat size="sm" label="Subjects" value={data.length} context={`${cold} cold start`} />
        <Stat size="sm" label="Cases" value={data.reduce((a, s) => a + s.cases, 0)} context="across all subjects" />
        <Stat size="sm" label="Personal rules" value={personal} context="active, subject-scoped" />
        <Stat size="sm" label="Best win rate" value={best ? `${best.winRate}%` : "—"} context={best?.name ?? "no subjects yet"} />
      </StatStrip>
      <OpTable>
        <thead>
          <tr>
            <th>Subject</th>
            <th className="max-[900px]:hidden">Address</th>
            <th className="n">Cases</th>
            <th className="n">Win rate</th>
            <th className="n">Excess vs SOL</th>
            <th className="max-[900px]:hidden">Personal rules</th>
            <th className="n max-[900px]:hidden">Last trade</th>
            <th>State</th>
            <th aria-label="Open" />
          </tr>
        </thead>
        <tbody>
          {data.map((s) => (
            <LinkRow key={s.id} onOpen={() => setSel(s)} aria-label={`Open ${s.name}`}>
              <td>
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-7 flex-none place-items-center rounded-full border border-ln font-mono text-xs text-ink">{s.name[0]}</span>
                  <span className="min-w-0">
                    <b className="font-medium text-ink">{s.name}</b>
                    <small className="block font-mono text-xs leading-4 text-sub">{s.id}</small>
                  </span>
                </span>
              </td>
              <td className="max-[900px]:hidden">
                <span className="cut font-mono text-xs" style={{ "--cut": "160px" } as CSSProperties} title={s.address}>
                  {s.address}
                </span>
              </td>
              <td className="n">{s.cases}</td>
              <td className="n">{s.winRate}%</td>
              <td className={`n ${s.excessVsSol == null ? "text-sub" : s.excessVsSol >= 0 ? "text-win" : "text-loss"}`}>{pctSigned(s.excessVsSol)}</td>
              <td className="max-[900px]:hidden">
                {s.personalRules.length ? (
                  <span className="flex gap-1">
                    {s.personalRules.map((r) => (
                      <Chip key={r}>{r}</Chip>
                    ))}
                  </span>
                ) : (
                  <span className="text-xs text-sub">Network only</span>
                )}
              </td>
              <td className="n max-[900px]:hidden">{s.lastTrade}</td>
              <td>
                <OpBadge tone={TONE[s.state]}>{s.state}</OpBadge>
              </td>
              <td className="w-8 text-right text-sub">
                <Icon name="right" />
              </td>
            </LinkRow>
          ))}
          {!data.length ? (
            <tr>
              <td colSpan={9} className="py-10 text-center text-sub">
                No subjects yet. A subject appears when your agent records a case with a subject_id (one per wallet or strategy).
              </td>
            </tr>
          ) : null}
        </tbody>
      </OpTable>
      <SlideOver open={!!sel} onClose={() => setSel(null)} width="side" title={sel?.name ?? ""} meta={sel ? <><span className="chip">{sel.id}</span><OpBadge tone={TONE[sel.state]}>{sel.state}</OpBadge></> : null}>
        {sel ? (
          <div className="flex flex-col gap-5">
            <StatStrip label="Subject record">
              <Stat label="Cases" value={sel.cases} context="settled" />
              <Stat label="Win rate" value={`${sel.winRate}%`} context="of settled cases" />
              <Stat label="Excess vs SOL" value={pctSigned(sel.excessVsSol)} tone={sel.excessVsSol != null && sel.excessVsSol >= 0 ? "win" : undefined} context="per trade, 24h" />
              <Stat label="Last trade" value={sel.lastTrade} context={isLive ? "not in the API yet" : "WAT today"} />
            </StatStrip>
            <div>
              <p className="lab mb-2">Personal rules</p>
              {sel.personalRules.length ? sel.personalRules.map((r) => <Chip key={r} className="mr-1">{r}</Chip>) : <p className="text-sub">Uses network rules until it has 10 settled cases.</p>}
            </div>
            <p className="text-sub">Address <span className="font-mono text-xs text-ink">{sel.address}</span></p>
          </div>
        ) : null}
      </SlideOver>
    </Page>
  );
}
