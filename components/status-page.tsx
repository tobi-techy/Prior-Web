import type { ReactNode } from "react";

/**
 * Full-page status screen (not found, error, misconfigured) in the console style:
 * a small mono label, one plain sentence, a short explanation and at most two actions.
 */
export function StatusPage({ code, title, children, actions }: { code: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-tx">
      <div className="w-full max-w-[460px]">
        <p className="mb-3 font-mono text-[11px] tracking-[0.08em] text-sub uppercase">{code}</p>
        <h1 className="mb-2 text-[22px] leading-tight font-medium">{title}</h1>
        {children ? <div className="text-sub">{children}</div> : null}
        {actions ? <div className="mt-6 flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </main>
  );
}
