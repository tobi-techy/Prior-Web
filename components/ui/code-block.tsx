import type { ReactNode } from "react";
import { CopyButton } from "./copy-id";

/** Terminal-style code block with a label and a copy button. */
export function CodeBlock({ label, code, prompt, dots, children, className = "" }: { label: string; code: string; prompt?: boolean; dots?: boolean; children?: ReactNode; className?: string }) {
  return (
    <div className={`term ${className}`}>
      <div className="term-top">
        {dots ? (
          <>
            <i className="size-2 rounded-full bg-[var(--quiet)]" />
            <i className="size-2 rounded-full bg-[var(--quiet)]" />
            <i className="size-2 rounded-full bg-[var(--quiet)]" />
          </>
        ) : null}
        <span className={`lab ${dots ? "ml-1.5" : ""}`}>{label}</span>
        <CopyButton text={code} />
      </div>
      <pre className="code m-0">
        {prompt ? <span className="pr">$ </span> : null}
        {children ?? code}
      </pre>
    </div>
  );
}
