import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "win" | "live" | "loss" | "review" | "check" | "warn" | "miss" | "klive";

/** Status pill. Colour carries one meaning: review pink, checking back blue, win green, loss red, paused amber. */
export function Badge({ tone = "neutral", children, className = "" }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  const t = tone === "neutral" ? "" : `pill-${tone}`;
  return <span className={`pill ${t} ${className}`}>{children}</span>;
}

export type OpTone = "" | "g" | "r" | "a" | "b" | "p";

/** Sans status pill used in the operator tables. */
export function OpBadge({ tone = "", children }: { tone?: OpTone; children: ReactNode }) {
  return <span className={`opill ${tone}`}>{children}</span>;
}
