/**
 * As-of time helpers. Console "now" is Thu 3 Dec 2026, 11:26 WAT; memory starts on 21 Nov.
 * As-of values are local WAT strings like "2026-12-02T09:00"; empty means now.
 */
const START = Date.parse("2026-11-21T00:00:00+01:00");
export const NOW_MS = Date.parse("2026-12-03T11:26:00+01:00");
const DAY = 86_400_000;
export const SPAN_DAYS = (NOW_MS - START) / DAY;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Days since 21 Nov 00:00 WAT for an as-of value ("" = now). */
export function asOfToDay(asOf: string): number {
  if (!asOf) return SPAN_DAYS;
  const t = Date.parse(`${asOf}:00+01:00`);
  return Number.isNaN(t) ? SPAN_DAYS : Math.max(0, Math.min(SPAN_DAYS, (t - START) / DAY));
}

/** Days since 21 Nov 00:00 WAT for an ISO instant the API sent, clamped to the window. */
export function isoToDay(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? SPAN_DAYS : Math.max(0, Math.min(SPAN_DAYS, (t - START) / DAY));
}

/** WAT wall-clock parts for a day offset. */
function parts(day: number) {
  const d = new Date(START + day * DAY + 3_600_000); // shift to WAT, then read as UTC
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
}
const pad = (n: number) => String(n).padStart(2, "0");

/** As-of value for a day offset, rounded to the hour. Returns "" at (or past) now. */
export function dayToAsOf(day: number): string {
  if (day >= SPAN_DAYS - 0.02) return "";
  const p = parts(Math.round(day * 24) / 24);
  return `${p.y}-${pad(p.mo + 1)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

/** "Sat 28 Nov 09:00 WAT" */
export function dayLabel(day: number, withWeekday = true): string {
  const p = parts(day);
  return `${withWeekday ? `${WD[p.wd]} ` : ""}${p.d} ${MONTHS[p.mo]} ${pad(p.h)}:${pad(p.mi)} WAT`;
}

/** "28 Nov" */
export function dayShort(day: number): string {
  const p = parts(day);
  return `${p.d} ${MONTHS[p.mo]}`;
}
