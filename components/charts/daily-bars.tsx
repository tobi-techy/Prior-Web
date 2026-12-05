"use client";

import { useState } from "react";

/**
 * One bar per day, rounded tops, brand blue, today's partial bar at 35%.
 * Hover or focus a bar for the exact figure, like the source's Chart.js tooltip.
 */
export function DailyBars({ data, label, tip }: { data: { label: string; day: string; usd: number }[]; label: string; tip: (d: { day: string; usd: number }, i: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.usd));
  const h = 220;
  const plot = h - 28;
  return (
    <div className="relative mt-6" style={{ height: h }} role="img" aria-label={label}>
      <div className="absolute inset-x-0 top-0 flex items-end" style={{ height: plot }}>
        {data.map((d, i) => {
          const last = i === data.length - 1;
          return (
            <div key={d.day} className="flex h-full min-w-0 flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <span
                tabIndex={0}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={tip(d, i)}
                className="block min-w-0 rounded-t outline-offset-2"
                style={{ width: "72%", height: `${(d.usd / max) * 100}%`, background: last ? "var(--bar-today)" : "var(--bar)" }}
              />
            </div>
          );
        })}
      </div>
      <div className="absolute inset-x-0 border-t border-ln" style={{ top: plot }} />
      <div className="absolute inset-x-0 flex text-xs text-sub" style={{ top: plot + 6 }}>
        {data.map((d) => (
          <span key={d.day} className="flex-1 text-center">
            {d.label}
          </span>
        ))}
      </div>
      {hover !== null && data[hover] ? (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-ink px-2 py-2 text-xs whitespace-nowrap text-bg"
          style={{ left: `${((hover + 0.5) / data.length) * 100}%`, top: Math.max(0, plot - (data[hover].usd / max) * plot - 40) }}
        >
          {tip(data[hover], hover)}
        </div>
      ) : null}
    </div>
  );
}
