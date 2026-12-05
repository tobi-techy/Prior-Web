import type { ReactNode } from "react";
import { PreviewChip, SampleChip } from "@/components/ui/chip";

/**
 * Operator-screen header: mid-size title, one plain line, actions on the right.
 * preview marks a screen the Prior API does not serve yet; sample marks bundled sample data.
 */
export function PageHeader({ title, sub, sample, preview, children }: { title: string; sub: string; sample?: boolean; preview?: boolean; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-[15px] leading-[22px] font-medium tracking-[-0.2px] text-ink">
          {title}
          <SampleChip show={!!sample} />
          {preview ? <PreviewChip /> : null}
        </h1>
        <p className="text-sub">{sub}</p>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

/** Centres console content at 1200px. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`stagger mx-auto w-full max-w-[1200px] ${className}`}>{children}</div>;
}
