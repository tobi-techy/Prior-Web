"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

/** Lists longer than this are virtualized; shorter ones render every row. */
export const VIRTUALIZE_OVER = 200;

/** The console's scrolling content area (#view), for tables that scroll with the page. */
export function useViewScroller(): RefObject<HTMLElement | null> {
  const ref = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    ref.current = document.getElementById("view");
  }, []);
  return ref;
}

/**
 * Table body rows, virtualized past VIRTUALIZE_OVER rows. Spacer rows above and below the window keep
 * the native table layout and sticky header. A zero-height sentinel row measures where the body starts
 * inside the scroller, so tables lower on a page virtualize correctly. The first screen renders on the server.
 */
export function VirtualRows<T>({ rows, scrollRef, rowHeight, cols, render }: { rows: T[]; scrollRef: RefObject<HTMLElement | null>; rowHeight: number; cols: number; render: (row: T, index: number) => ReactNode }) {
  const enabled = rows.length > VIRTUALIZE_OVER;
  const sentinel = useRef<HTMLTableRowElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const s = sentinel.current;
    if (!enabled || !el || !s) return;
    setMargin(s.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop);
  }, [enabled, scrollRef, rows.length]);
  const v = useVirtualizer({
    count: enabled ? rows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 12,
    scrollMargin: margin,
    initialRect: { width: 1200, height: 1000 },
  });
  if (!enabled) return <>{rows.map((r, i) => render(r, i))}</>;
  const items = v.getVirtualItems();
  const top = Math.max(0, (items[0]?.start ?? margin) - margin);
  const bottom = Math.max(0, v.getTotalSize() - ((items[items.length - 1]?.end ?? margin) - margin));
  return (
    <>
      <tr ref={sentinel} aria-hidden="true" style={{ height: 0 }} />
      {top > 0 ? (
        <tr aria-hidden="true">
          <td colSpan={cols} style={{ height: top, padding: 0, border: 0 }} />
        </tr>
      ) : null}
      {items.map((it) => render(rows[it.index]!, it.index))}
      {bottom > 0 ? (
        <tr aria-hidden="true">
          <td colSpan={cols} style={{ height: bottom, padding: 0, border: 0 }} />
        </tr>
      ) : null}
    </>
  );
}
