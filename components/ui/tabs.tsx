"use client";

import type { ReactNode } from "react";

export interface TabItem<T extends string> {
  id: T;
  label: ReactNode;
}

/**
 * Segmented tabs. `mono` is the console's caps style; `sans` is the Overview and operator style.
 * Arrow keys move between tabs.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  variant = "mono",
  size,
  className = "",
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  variant?: "mono" | "sans";
  size?: "sm";
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`${variant === "sans" ? "seg-sans" : "seg"} ${size === "sm" ? "seg-sm" : ""} ${className}`}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const i = items.findIndex((t) => t.id === value);
        const next = items[(i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length];
        if (next) onChange(next.id);
      }}
    >
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Underlined tab strip (Evals, Playground code). */
export function LineTabs<T extends string>({ items, value, onChange, label }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-0.5 border-b border-ln">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          onClick={() => onChange(t.id)}
          className="-mb-px h-9 border-b-2 border-transparent px-3 text-[13px] font-medium text-sub hover:text-ink aria-selected:border-ink aria-selected:text-ink"
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
