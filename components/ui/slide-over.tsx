"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CoinGeckoAttribution } from "./coingecko-attribution";
import { Icon } from "./icon";

/**
 * Right slide-over used for Cases, Rules, Check-backs, keys and graph nodes.
 * 240ms slide, light dim behind, Esc closes, focus moves in and back out.
 */
export function SlideOver({
  open,
  onClose,
  title,
  meta,
  tabs,
  footer,
  width = "case",
  children,
  onPrev,
  onNext,
  attribution = false,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  meta?: ReactNode;
  tabs?: ReactNode;
  footer?: ReactNode;
  width?: "case" | "side" | "narrow";
  children: ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  /** Show "Data by Coingecko API" under the content, for panels that show market data. */
  attribution?: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;
    const t = setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "j" && onNext) onNext();
      if (e.key === "k" && onPrev) onPrev();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      if (lastFocus.current instanceof HTMLElement) lastFocus.current.focus();
    };
  }, [open, onClose, onNext, onPrev]);

  const w = width === "narrow" ? "w-[min(520px,100vw)]" : width === "side" ? "w-[min(720px,100vw)]" : "w-[min(920px,64vw)] max-[640px]:w-screen";

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-[var(--dim)] transition-[opacity,visibility] duration-200 ${open ? "visible opacity-100" : "invisible opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-hidden={!open}
        aria-label={typeof title === "string" ? title : "Details"}
        className={`fixed inset-y-0 right-0 z-[31] flex ${w} flex-col border-l border-ln bg-surface transition-[transform,visibility] duration-[240ms] ease-[cubic-bezier(.2,.8,.2,1)] ${open ? "visible translate-x-0" : "invisible translate-x-full"}`}
      >
        {open ? (
          <>
            <div className="flex flex-none items-start gap-4 px-5 pt-4 pb-3">
              <div className="min-w-0">
                <h2 className="h">{title}</h2>
                {meta ? <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div> : null}
              </div>
              <div className="ml-auto flex items-center gap-1">
                {onPrev ? (
                  <button type="button" className="more" onClick={onPrev} aria-label="Previous (K)" title="Previous · K">
                    <Icon name="down" className="rotate-180" />
                  </button>
                ) : null}
                {onNext ? (
                  <button type="button" className="more" onClick={onNext} aria-label="Next (J)" title="Next · J">
                    <Icon name="down" />
                  </button>
                ) : null}
                <button ref={closeRef} type="button" className="more" onClick={onClose} aria-label="Close" title="Close · Esc">
                  <Icon name="close" size={14} />
                </button>
              </div>
            </div>
            {tabs ? <div className="flex-none border-b border-ln px-5 pb-3">{tabs}</div> : null}
            <div className="min-h-0 flex-1 overflow-auto p-5">
              {children}
              {attribution ? (
                <div className="mt-8 flex justify-end">
                  <CoinGeckoAttribution />
                </div>
              ) : null}
            </div>
            {footer ? <div className="flex flex-none flex-wrap items-center gap-2 border-t border-ln px-5 py-3">{footer}</div> : null}
          </>
        ) : null}
      </aside>
    </>
  );
}
