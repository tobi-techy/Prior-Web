import { AdapterPageSchema, type ApiAdapter } from "../schemas";
import { apiTimeMs } from "@/lib/time";
import type { PriceSource } from "@/lib/types";

export const parseAdapterPage = (json: unknown) => AdapterPageSchema.parse(json);

const hostOf = (id: string) => {
  try {
    return new URL(id).host || id;
  } catch {
    return id;
  }
};

/**
 * GET /v1/adapters lists every price feed a check-back read, one row per request URL. The console
 * groups them by host, so one source (api.coingecko.com) is one row with its feeds, readings and
 * failures added up and its newest sync. Nothing is filled in: a source with no sync says so.
 */
export function mapPriceSources(rows: ApiAdapter[]): PriceSource[] {
  const by = new Map<string, PriceSource & { lastMs: number }>();
  for (const r of rows) {
    const host = hostOf(r.id);
    const ms = r.last_sync ? apiTimeMs(r.last_sync) : NaN;
    const cur = by.get(host) ?? { host, feeds: 0, readings: 0, failed: 0, lastSync: null, lastStatus: null, lastMs: -Infinity };
    cur.feeds += 1;
    cur.readings += r.readings;
    cur.failed += r.failed;
    if (r.last_sync && (Number.isNaN(ms) ? cur.lastSync == null : ms > cur.lastMs)) {
      cur.lastMs = Number.isNaN(ms) ? cur.lastMs : ms;
      cur.lastSync = Number.isNaN(ms) ? r.last_sync : new Date(ms).toISOString();
      cur.lastStatus = r.last_status ?? r.status;
    }
    by.set(host, cur);
  }
  return [...by.values()]
    .sort((a, b) => b.readings - a.readings)
    .map((s) => ({ host: s.host, feeds: s.feeds, readings: s.readings, failed: s.failed, lastSync: s.lastSync, lastStatus: s.lastStatus }));
}
