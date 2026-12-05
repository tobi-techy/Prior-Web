/** Formats a signed USD amount with a true minus sign: +$412, −$18. */
export function usd(v: number, opts: { sign?: boolean } = {}): string {
  const abs = `$${Math.abs(v).toLocaleString("en-US")}`;
  if (v < 0) return `−${abs}`;
  return opts.sign ? `+${abs}` : abs;
}

export function pct(v: number, digits = 1): string {
  const s = Math.abs(v).toFixed(digits);
  return v < 0 ? `−${s}%` : `+${s}%`;
}

export function relMinutes(m: number | null): string {
  if (m == null) return "Never";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  const d = Math.round(m / 1440);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
}
