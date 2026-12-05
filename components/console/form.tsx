import type { ReactNode } from "react";

/** Labelled field used on Playground, Evals and Settings. */
export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 ${wide ? "col-span-full" : ""}`}>
      <span className="text-xs leading-4 font-medium text-sub">{label}</span>
      {children}
    </label>
  );
}

export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label?: string }) {
  return (
    <select className="input cursor-pointer pr-1.5" value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="tog text-xs font-medium" onClick={() => onChange(!checked)}>
      <i />
      {children}
    </button>
  );
}
