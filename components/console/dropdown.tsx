"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { useDismiss } from "./use-dismiss";

/** Top-bar picker (As of, Subjects): a small button with a radio menu below it. */
export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  menuLabel,
}: {
  label: ReactNode;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  menuLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  return (
    <span ref={ref} className="relative">
      <button type="button" className="btn h-[26px] gap-1 px-2" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>{label}</span>
        <Icon name="down" size={14} className="text-sub" />
      </button>
      {open ? (
        <span role="menu" aria-label={menuLabel} className="pop top-[calc(100%+4px)] left-0 block">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={o.id === value}
              className={`mi ${o.id === value ? "font-medium" : ""}`}
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
            >
              {o.label}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
