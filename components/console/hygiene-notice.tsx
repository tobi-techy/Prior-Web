"use client";

import { Icon } from "@/components/ui/icon";
import type { Hygiene } from "@/lib/memory-hygiene";

/**
 * Three failures that are invisible one rule at a time. Rendered only when something is wrong, so a
 * healthy memory stays quiet.
 */
export function HygieneNotice({ hygiene, onOpen }: { hygiene: Hygiene; onOpen: (id: string) => void }) {
  const { contradictions, duplicates, untestable } = hygiene;
  if (!contradictions.length && !duplicates.length && !untestable.length) return null;

  const pair = ([a, b]: [string, string], i: number) => (
    <span key={`${a}-${b}`}>
      {i ? " · " : ""}
      <button type="button" className="underline underline-offset-2" onClick={() => onOpen(a)}>
        {a}
      </button>{" "}
      vs{" "}
      <button type="button" className="underline underline-offset-2" onClick={() => onOpen(b)}>
        {b}
      </button>
    </span>
  );

  return (
    <div className="mt-3 flex flex-col gap-1 border-l-2 border-warn pl-3 text-xs">
      {contradictions.length ? (
        <p className="text-ink">
          <Icon name="warn" size={14} className="mr-1.5 inline align-[-2px] text-warn" />
          {contradictions.length} rule pair{contradictions.length === 1 ? "" : "s"} read the same condition and disagree, so which one wins depends on order:{" "}
          {contradictions.map(pair)}
        </p>
      ) : null}
      {duplicates.length ? (
        <p className="text-ink">
          {duplicates.length} duplicate pair{duplicates.length === 1 ? "" : "s"}: {duplicates.map(pair)}
          <span className="text-sub"> Both fire and both count evidence, so each looks better supported than it is.</span>
        </p>
      ) : null}
      {untestable.length ? (
        <p className="text-ink">
          {untestable.length} active rule{untestable.length === 1 ? "" : "s"} cannot be tested: <span className="font-mono">{untestable.join(", ")}</span>
          <span className="text-sub"> No condition means no case can trip them, yet they are counted as active.</span>
        </p>
      ) : null}
    </div>
  );
}
