import type { ReactNode } from "react";
import { GLOSSARY, type GlossaryKey } from "@/lib/glossary";

/**
 * A jargon word with a dotted underline. Hover or focus shows a one-line plain definition.
 * Pure CSS so it works inside tables, headers and slide-overs.
 */
export function Term({ k, children, align = "left" }: { k: GlossaryKey; children?: ReactNode; align?: "left" | "right" }) {
  const def = GLOSSARY[k];
  return (
    <span tabIndex={0} className="group relative inline cursor-help underline decoration-strong decoration-dotted underline-offset-[3px] outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-check">
      {children ?? k}
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute top-[calc(100%+6px)] z-40 w-max max-w-[260px] rounded-md bg-ink px-2 py-1.5 text-left font-sans text-xs leading-4 font-medium tracking-normal whitespace-normal normal-case text-on-ink no-underline opacity-0 transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 ${align === "right" ? "right-0" : "left-0"}`}
      >
        {def}
      </span>
    </span>
  );
}
