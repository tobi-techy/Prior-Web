import type { SVGProps } from "react";

/** The console's 16px line icons, from the static console's icon map. */
const PATHS = {
  home: <><path d="M2.5 7L8 2.5 13.5 7v6.5h-11z" /><path d="M6.5 13.5v-4h3v4" /></>,
  overview: <><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" /><rect x="9" y="2.5" width="4.5" height="4.5" rx="1" /><rect x="2.5" y="9" width="4.5" height="4.5" rx="1" /><rect x="9" y="9" width="4.5" height="4.5" rx="1" /></>,
  cases: <path d="M2.5 4h11M2.5 8h11M2.5 12h7" />,
  memory: <path d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z" />,
  key: <><circle cx="5.5" cy="10.5" r="3" /><path d="M7.6 8.4L13 3M11 5l1.8 1.8" /></>,
  playground: <path d="M5 3.5v9l7.5-4.5z" />,
  subjects: <><circle cx="8" cy="5.5" r="2.5" /><path d="M3 13.5c.8-2.5 2.7-3.5 5-3.5s4.2 1 5 3.5" /></>,
  clock: <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3.2l2 1.3" /></>,
  evals: <><path d="M3.5 2.5h7l2 2v9h-9z" /><path d="M6 8l1.5 1.5 2.5-3" /></>,
  adapters: <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" />,
  doc: <><path d="M3.5 2.5h7l2 2v9h-9z" /><path d="M5.5 7h5M5.5 10h3" /></>,
  docs: <path d="M3.5 2.5h6l3 3v8h-9z M9.5 2.5v3h3" />,
  bell: <><path d="M4 11V7a4 4 0 018 0v4l1 1.5H3z" /><path d="M6.5 14h3" /></>,
  coins: <><ellipse cx="8" cy="5" rx="5" ry="2" /><path d="M3 5v6c0 1.1 2.2 2 5 2s5-.9 5-2V5M3 8c0 1.1 2.2 2 5 2s5-.9 5-2" /></>,
  check: <path d="M3 8.3l3 3 7-7" strokeWidth={1.8} />,
  copy: <><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5v-2a1 1 0 00-1-1h-6a1 1 0 00-1 1v6a1 1 0 001 1h2" /></>,
  down: <path d="M5 6.5l3 3 3-3" />,
  right: <path d="M6.5 4.5l3.5 3.5-3.5 3.5" />,
  sort: <path d="M5 3v10M2.5 10.5L5 13l2.5-2.5M11 13V3M8.5 5.5L11 3l2.5 2.5" />,
  filter: <path d="M2.5 3.5h11L9.5 8.5v4l-3 1v-5z" />,
  search: <><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></>,
  export: <path d="M8 2.5v7M5 6.5l3 3 3-3M3 12.5h10" />,
  dots: <><circle cx="3.5" cy="8" r=".6" /><circle cx="8" cy="8" r=".6" /><circle cx="12.5" cy="8" r=".6" /></>,
  sparkle: <><path d="M7 2.5l1.3 3.2 3.2 1.3-3.2 1.3L7 11.5 5.7 8.3 2.5 7l3.2-1.3z" /><path d="M12 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" /></>,
  monitor: <><rect x="2" y="3" width="12" height="8.5" rx="1.5" /><path d="M6 14h4M8 11.5V14" /></>,
  moon: <path d="M13.5 9.5A5.5 5.5 0 016.5 2.5a5.5 5.5 0 107 7z" />,
  sun: <><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.06 1.06M11.54 11.54l1.06 1.06M3.4 12.6l1.06-1.06M11.54 4.46l1.06-1.06" /></>,
  warn: <><path d="M8 2.5l6 10.5H2z" /><path d="M8 6.5v3M8 11.3v.1" /></>,
  list: <path d="M5.5 4.5h8M5.5 8h8M5.5 11.5h8M2.5 4.5h.1M2.5 8h.1M2.5 11.5h.1" />,
  info: <><circle cx="8" cy="8" r="5.5" /><path d="M8 7.5v3.5M8 5.2v.1" /></>,
  up: <path d="M8 13V3M4 7l4-4 4 4" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  calendar: <><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" /><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className = "", ...rest }: { name: IconName; size?: 14 | 16 } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`ico ${size === 14 ? "ico-14" : ""} ${className}`} {...rest}>
      {PATHS[name]}
    </svg>
  );
}
