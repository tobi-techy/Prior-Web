"use client";

import { useState } from "react";
import { copyText } from "@/components/ui/copy";
import { SETUP_PROMPT } from "@/lib/data/marketing";

/** Copies the setup prompt and flips its label to "Copied" for 1.5s. */
export function CopyPromptButton({ label }: { label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="mk-btn mk-copyprompt"
      onClick={() => {
        void copyText(SETUP_PROMPT);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <rect
          x="5.5"
          y="5.5"
          width="8"
          height="8"
          rx="1.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <path
          d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      </svg>
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}

/** Copies the text of a code block on the page. */
export function CodeCopyButton({ targetId }: { targetId: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="mk-copy"
      onClick={() => {
        void copyText(document.getElementById(targetId)?.textContent ?? "");
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}
