"use client";

import { useState } from "react";
import { copyText } from "./copy";

/** Mono id that copies itself on click: case_8f3a21, R-14. */
export function CopyId({ id, className = "" }: { id: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`copyid relative ${className}`}
      title="Click to copy"
      aria-label={`Copy ${id}`}
      onClick={(e) => {
        e.stopPropagation();
        void copyText(id);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      {id}
      <span
        aria-live="polite"
        className={`pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded-md bg-ink px-2 py-1 font-sans text-xs font-medium text-on-ink transition-opacity ${done ? "opacity-100" : "opacity-0"}`}
      >
        {done ? "Copied" : ""}
      </span>
    </button>
  );
}

/** Copy button with a short "Copied" state. */
export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`btn ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        void copyText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
        <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
        <path d="M10.5 5.5v-2a1 1 0 00-1-1h-6a1 1 0 00-1 1v6a1 1 0 001 1h2" />
      </svg>
      {done ? "Copied" : label}
    </button>
  );
}
