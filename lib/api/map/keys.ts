import { KeyCreatedSchema, KeyPageSchema, UsagePageSchema, type ApiKeyRow, type ApiUsageRow } from "../schemas";
import { watDay, watDayTime } from "@/lib/time";
import type { ApiKey, UsageRow } from "@/lib/types";

/** Who minted the key: the creating key's name, or the key id when the name is gone. */
const creatorName = (made: ApiKeyRow["created_by"]): string | null => {
  if (!made) return null;
  if (made.cli) return "cli";
  return made.name ?? made.key_id ?? null;
};

export const parseKeyPage = (json: unknown) => KeyPageSchema.parse(json);
export const parseKeyCreated = (json: unknown) => KeyCreatedSchema.parse(json);
export const parseUsagePage = (json: unknown) => UsagePageSchema.parse(json);

/**
 * API keys row from GET /v1/keys. Last used comes from /v1/usage (by day, so it is a day, not a minute).
 * A key made before v8 has no kind, and is a user key. The token is never part of this type: only the
 * create response carries one, and the console maps that response with mapCreatedKey instead.
 */
export function mapKey(k: ApiKeyRow, lastUsedDay: string | null): ApiKey {
  return {
    id: k.id,
    name: k.name,
    kind: k.kind ?? "user",
    env: k.env,
    last4: "",
    prefix: k.prefix,
    scopes: k.scopes,
    lastUsedMin: null,
    lastUsedAt: lastUsedDay,
    createdBy: creatorName(k.created_by),
    created: watDay(k.created_at),
    expiresAt: k.expires_at ?? null,
    revoked: k.revoked_at ? watDayTime(k.revoked_at) : undefined,
  };
}

/**
 * The one response that carries a token. Everything else about the key is the same row shape, so the
 * caller holds the token in memory just long enough to show it once and never stores it.
 */
export function mapCreatedKey(json: unknown): { token: string; row: ApiKey } {
  const made = parseKeyCreated(json);
  return { token: made.token, row: mapKey(made, null) };
}

/** Latest day each key appears in usage. */
export function lastUsedByKey(rows: ApiUsageRow[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of rows) if (!m.has(r.key_id) || (m.get(r.key_id) ?? "") < r.day) m.set(r.key_id, r.day);
  return m;
}

export const mapUsage = (r: ApiUsageRow): UsageRow => ({ id: r.id, day: r.day, keyId: r.key_id, keyName: r.key_name ?? r.key_id, prefix: r.prefix, calls: r.calls, errors: r.errors });
