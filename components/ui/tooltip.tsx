/** Small info dot with a hover/focus tooltip. Pure CSS, keyboard reachable. */
export function Tooltip({ text }: { text: string }) {
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={text}
      className="group relative ml-1 inline-flex cursor-help rounded-full align-middle text-sub"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="ico ico-14">
        <circle cx="8" cy="8" r="5.5" />
        <path d="M8 7.5v3.5M8 5.2v.1" />
      </svg>
      <span className="pointer-events-none absolute top-[calc(100%+6px)] -left-2 z-20 w-max max-w-60 rounded-md bg-ink px-2 py-1.5 text-left font-sans text-xs font-medium tracking-normal normal-case text-on-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        {text}
      </span>
    </span>
  );
}
