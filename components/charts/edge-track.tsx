/** Rolling 30-day excess on a −5%…+5% track with the 0% pause line. */
export function EdgeTrack({ value }: { value: number }) {
  const clamp = Math.max(-5, Math.min(5, value));
  const zero = 50;
  const at = 50 + clamp * 10;
  const good = value >= 0;
  return (
    <div>
      <div className="relative mt-3 mb-1.5 h-1 max-w-[360px] rounded-full bg-soft" role="img" aria-label={`30-day excess ${value}% against a 0% pause line`}>
        <b className={`absolute inset-y-0 rounded-full ${good ? "bg-win" : "bg-warn"}`} style={{ left: `${Math.min(zero, at)}%`, width: `${Math.abs(at - zero)}%` }} />
        <i className="absolute -top-[3px] h-2.5 w-px bg-ink" style={{ left: `${zero}%` }} />
      </div>
      <div className="flex max-w-[360px] justify-between font-mono text-xs leading-4 text-sub">
        <span>−5%</span>
        <span>0% pause line</span>
        <span>+5%</span>
      </div>
    </div>
  );
}
