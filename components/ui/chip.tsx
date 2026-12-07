import type { ReactNode } from "react";

/** Outlined mono chip for rule ids and scopes: R-14, Personal. */
export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`chip ${className}`}>{children}</span>;
}

/** API key scope chip. Data palette, not status colour. */
export function ScopeChip({ scope }: { scope: "record" | "recall" | "read" | "admin" }) {
  return <span className={`kchip kchip-${scope}`}>{scope}</span>;
}

/** Marks placeholder numbers while the console reads bundled sample data. */
export function SampleChip({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="sample-chip" title="These numbers are sample data. Set PRIOR_API_URL and PRIOR_API_KEY on the console host to read your agent.">
      Sample data
    </span>
  );
}

/** Marks a case the API calls synthetic or recorded in `env: test`: seeded demo data, no on-chain trade. */
export function SyntheticChip({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="sample-chip" title="Synthetic case: seeded demo data, not a real decision, so there is no on-chain execution to show.">
      Synthetic
    </span>
  );
}

/** Marks a screen or section the Prior API does not serve yet. Its content is illustrative. */
export function PreviewChip({ note = "Not served by the Prior API yet. Shown for layout only." }: { note?: string }) {
  return (
    <span className="sample-chip" title={note}>
      Preview
    </span>
  );
}
