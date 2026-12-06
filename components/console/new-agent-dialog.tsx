"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AgentSetup, StepHeading, type AgentSetupState } from "@/components/onboarding/agent-setup";
import { Icon } from "@/components/ui/icon";
import type { SetupDeps } from "@/lib/onboarding/setup";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * A modal card over the console: Esc and the close button dismiss it, Tab stays inside, focus goes back
 * to whatever opened it. Below 640px it is a bottom sheet.
 */
export function Dialog({
  title,
  onClose,
  children,
  returnFocusTo,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Where focus goes on close when the opener is gone (a menu item that closed with its menu). */
  returnFocusTo?: () => HTMLElement | null;
}) {
  const card = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    const opener = document.activeElement !== document.body ? document.activeElement : (returnFocusTo?.() ?? null);
    const root = card.current;
    // React applies autoFocus without the attribute, so the first field wins, then the first control.
    const first = root?.querySelector<HTMLElement>("input:not([disabled]), textarea") ?? root?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const head = items[0]!;
      const tail = items[items.length - 1]!;
      if (!root.contains(document.activeElement)) {
        e.preventDefault();
        head.focus();
      } else if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      const back = opener instanceof HTMLElement && opener.isConnected ? opener : returnFocusTo?.();
      back?.focus();
    };
  }, [mounted, onClose, returnFocusTo]);

  if (!mounted) return null;
  return createPortal(
    <div className="au-root au-dialog">
      <div className="au-dialog__dim" aria-hidden="true" onClick={onClose} />
      <div ref={card} className="au-dialog__card" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="au-dialog__head">
          <p className="au-dialog__name" id={titleId}>
            {title}
          </p>
          <button type="button" className="au-dialog__close" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="au-dialog__body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * New agent, without leaving the console: the same three steps as first-run setup. Creating the agent
 * already makes it the console's active agent on the server, so closing at any point after step 1, or
 * finishing, refreshes the console onto it.
 */
export function NewAgentDialog({
  deps,
  context,
  onClose,
  onFinish,
  initial,
  returnFocusTo,
}: {
  deps: SetupDeps;
  context: "first" | "another";
  /** Closed before or after the agent exists; `created` says which. */
  onClose: (created: boolean) => void;
  onFinish: () => void;
  initial?: Partial<AgentSetupState>;
  returnFocusTo?: () => HTMLElement | null;
}) {
  const created = useRef(Boolean(initial?.agentName));
  const close = useCallback(() => onClose(created.current), [onClose]);
  return (
    <Dialog title="New agent" onClose={close} returnFocusTo={returnFocusTo}>
      <StepHeading.Provider value="h2">
        <AgentSetup
          deps={deps}
          context={context}
          initial={initial}
          finish={{ onFinish }}
          onAgentCreated={() => {
            created.current = true;
          }}
        />
      </StepHeading.Provider>
    </Dialog>
  );
}
