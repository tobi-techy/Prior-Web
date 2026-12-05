import { KeyCreatedSchema, KeyPageSchema, UsagePageSchema, type ApiKeyRow, type ApiUsageRow } from "../schemas";
import { watDay, watDayTime } from "@/lib/time";
import type { ApiKey, UsageRow } from "@/lib/types";

export const parseKeyPage = (json: unknown) => KeyPageSchema.parse(json);
export const parseKeyCreated = (json: unknown) => KeyCreatedSchema.parse(json);
export const parseUsagePage = (json: unknown) => UsagePageSchema.parse(json);

/**
 * API keys row from GET /v1/keys. Last used comes from /v1/usage (by day, so it is a day, not a minute);
 * who created a key is not recorded by the API.
 */
export function mapKey(k: ApiKeyRow, lastUsedDay: string | null): ApiKey {
  return {
    id: k.id,
    name: k.name,
    env: k.env,
    last4: "",
    prefix: k.prefix,
    scopes: k.scopes,
    lastUsedMin: null,
    lastUsedAt: lastUsedDay,
    createdBy: null,
    created: watDay(k.created_at),
    revoked: k.revoked_at ? watDayTime(k.revoked_at) : undefined,
  };
}

/** Latest day each key appears in usage. */
export function lastUsedByKey(rows: ApiUsageRow[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of rows) if (!m.has(r.key_id) || (m.get(r.key_id) ?? "") < r.day) m.set(r.key_id, r.day);
  return m;
}

export const mapUsage = (r: ApiUsageRow): UsageRow => ({ id: r.id, day: r.day, keyId: r.key_id, keyName: r.key_name ?? r.key_id, prefix: r.prefix, calls: r.calls, errors: r.errors });
