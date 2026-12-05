import type { ReactNode } from "react";

type Tone = "review" | "warn" | "win" | undefined;
const toneClass = (t: Tone) => (t === "review" ? "text-review" : t === "warn" ? "text-warn" : t === "win" ? "text-win" : "text-ink");

/** One cell of a stat strip: label, number, context. Numbers never stand alone. */
export function Stat({ label, value, context, tone, tag, size = "md" }: { label: ReactNode; value: ReactNode; context: ReactNode; tone?: Tone; tag?: ReactNode; size?: "md" | "sm" }) {
  return (
    <div className={`flex min-w-0 flex-col ${size === "sm" ? "gap-1 px-4 py-3.5" : "gap-0.5 px-3.5 py-2.5"}`}>
      <p className="flex items-center gap-1.5 text-xs leading-[18px] text-sub">
        {label}
        {tag}
      </p>
      <p className={`text-xl leading-7 font-medium tracking-[-0.3px] tabular-nums ${toneClass(tone)}`}>{value}</p>
      <p className={`truncate text-xs leading-4 text-sub ${size === "sm" ? "font-sans" : "font-mono"}`}>{context}</p>
    </div>
  );
}

export function StatStrip({ children, className = "", label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <section aria-label={label} className={`stats ${className}`}>
      {children}
    </section>
  );
}
