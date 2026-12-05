/** Wall-clock formatting in WAT (Africa/Lagos). Deterministic on server and client, so no hydration drift. */
const TZ = "Africa/Lagos";

const hm = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const dm = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short" });
const wdm = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });

const parse = (iso: string) => new Date(iso);

/** "11:02" */
export const watTime = (iso: string) => hm.format(parse(iso));
/** "30 Nov" */
export const watDay = (iso: string) => dm.format(parse(iso));
/** "30 Nov 01:00" */
export const watDayTime = (iso: string) => `${watDay(iso)} ${watTime(iso)}`;
/** "Mon 30 Nov 01:00 WAT" */
export const watLong = (iso: string) => `${wdm.format(parse(iso)).replace(",", "")} ${watTime(iso)} WAT`;

/** Minutes from `now` until `iso` (negative when past). */
export const minutesUntil = (iso: string, now: number = Date.now()) => Math.round((parse(iso).getTime() - now) / 60_000);

/** "in 38m", "3h ago", "2 days ago" */
export function relative(iso: string, now: number = Date.now()): string {
  const m = minutesUntil(iso, now);
  const a = Math.abs(m);
  const unit = a < 60 ? `${a}m` : a < 1440 ? `${Math.round(a / 60)}h` : `${Math.round(a / 1440)} ${Math.round(a / 1440) === 1 ? "day" : "days"}`;
  return m >= 0 ? `in ${unit}` : `${unit} ago`;
}

/** Console as-of value ("2026-12-02T09:00", WAT wall clock) to an ISO instant for the API's as_of. */
export const asOfToIso = (asOf: string) => (asOf ? new Date(`${asOf}:00+01:00`).toISOString() : "");
