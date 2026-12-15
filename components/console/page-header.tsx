import type { ReactNode } from "react";
import { PreviewChip } from "@/components/ui/chip";

/**
 * Operator-screen header: mid-size title, one plain line, actions on the right.
 * preview marks a screen the Prior API does not serve yet. Sample mode is labelled once, in the top bar.
 */
export function PageHeader({ title, sub, preview, children }: { title: string; sub: string; preview?: boolean; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-[15px] leading-[22px] font-medium tracking-[-0.2px] text-ink">
          {title}
          {preview ? <PreviewChip /> : null}
        </h1>
        <p className="text-sub">{sub}</p>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

/** The console's content column: the full width of the view, so tables get every pixel. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`stagger w-full ${className}`}>{children}</div>;
}
