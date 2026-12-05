import type { ReactNode } from "react";

/** Outlined mono chip for rule ids and scopes: R-14, Personal. */
export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`chip ${className}`}>{children}</span>;
}

/** API key scope chip. Data palette, not status colour. */
export function ScopeChip({ scope }: { scope: "record" | "recall" | "read" }) {
  return <span className={`kchip kchip-${scope}`}>{scope}</span>;
}

/** Marks placeholder numbers while the console reads bundled sample data. */
export function SampleChip({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="sample-chip" title="These numbers are sample data. Set NEXT_PUBLIC_PRIOR_API_URL to read your agent.">
      Sample data
    </span>
  );
}
