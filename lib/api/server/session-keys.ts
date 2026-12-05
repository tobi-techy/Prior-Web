import "server-only";
import { PriorApiError } from "../errors";
import { ProvisionSessionKeySchema } from "../schemas/provision";

/**
 * Short-lived Prior session keys, one per (user, agent), minted with the console's provision-scoped
 * service key. They live only in this process: never in a response, a log line or the browser.
 *
 * A cached key is reused until less than 20 percent of its life is left, then reminted. Concurrent
 * requests for the same pair share one mint. Sign-out revokes the keys it can still see.
 */
export interface SessionKey {
  token: string;
  keyId: string;
  /** Epoch ms, from the API's expires_at. */
  expiresAt: number;
}

const TTL_SECONDS = 900;
const REFRESH_BELOW = 0.2;
const MAX_ENTRIES = 500;
const MINT_TIMEOUT_MS = 10_000;

interface Entry extends SessionKey {
  /** Full minted life, so "20 percent left" survives a clock that drifts. */
  ttlMs: number;
}

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry>>();

const pair = (userId: string, agentId: string) => `${userId}:${agentId}`;
const publicKey = (e: Entry): SessionKey => ({ token: e.token, keyId: e.keyId, expiresAt: e.expiresAt });

function remember(key: string, entry: Entry) {
  entries.delete(key);
  entries.set(key, entry);
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!);
}

/** A key is reusable until the last fifth of its life. */
function reusable(entry: Entry | undefined, now: number): entry is Entry {
  return !!entry && now < entry.expiresAt - entry.ttlMs * REFRESH_BELOW;
}

function provisionTarget(): { url: string; key: string } {
  const url = (process.env.PRIOR_API_URL ?? "").replace(/\/$/, "");
  const key = process.env.PRIOR_SERVICE_KEY ?? "";
  if (!url || !key) throw new PriorApiError(503, "not_configured", "PRIOR_API_URL and PRIOR_SERVICE_KEY are not set");
  return { url, key };
}

async function mint(accountId: string, agentId: string): Promise<Entry> {
  const { url, key } = provisionTarget();
  const mintedAt = Date.now();
  let res: Response;
  try {
    res = await fetch(`${url}/v1/provision/session-keys`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ account_id: accountId, agent_id: agentId, ttl_seconds: TTL_SECONDS }),
      cache: "no-store",
      signal: AbortSignal.timeout(MINT_TIMEOUT_MS),
    });
  } catch {
    throw new PriorApiError(502, "upstream_unreachable", "Prior API is unreachable");
  }
  if (!res.ok) throw new PriorApiError(res.status, "session_key_refused", "the Prior API did not mint a session key");
  const parsed = ProvisionSessionKeySchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new PriorApiError(502, "bad_body", "the Prior API answered with an unexpected session key");
  const expiresAt = Date.parse(parsed.data.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= mintedAt) throw new PriorApiError(502, "bad_body", "the Prior API minted a session key that is already expired");
  return { token: parsed.data.token, keyId: parsed.data.key_id, expiresAt, ttlMs: expiresAt - mintedAt };
}

/** The session key for one user's agent, minting it when there is none or it is nearly spent. */
export async function getSessionKey(q: { userId: string; accountId: string; agentId: string }): Promise<SessionKey> {
  const key = pair(q.userId, q.agentId);
  const hit = entries.get(key);
  if (reusable(hit, Date.now())) {
    remember(key, hit);
    return publicKey(hit);
  }
  const running = inflight.get(key);
  if (running) return publicKey(await running);
  const pending = mint(q.accountId, q.agentId)
    .then((entry) => {
      remember(key, entry);
      return entry;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, pending);
  return publicKey(await pending);
}

/** Drops a cached key without revoking it, so the next call mints a fresh one (used after a 401). */
export function forgetSessionKey(userId: string, agentId: string) {
  entries.delete(pair(userId, agentId));
}

/** Revokes and forgets every session key this process holds for a user, on sign-out. Best effort. */
export async function revokeUserSessionKeys(userId: string): Promise<void> {
  const prefix = `${userId}:`;
  const targets = [...entries].filter(([k]) => k.startsWith(prefix));
  for (const [k] of targets) entries.delete(k);
  const target = (() => {
    try {
      return provisionTarget();
    } catch {
      return null;
    }
  })();
  if (!target) return;
  await Promise.allSettled(
    targets.map(([, entry]) =>
      fetch(`${target.url}/v1/provision/session-keys/${encodeURIComponent(entry.keyId)}/revoke`, {
        method: "POST",
        headers: { Authorization: `Bearer ${target.key}`, "Content-Type": "application/json", Accept: "application/json" },
        body: "{}",
        cache: "no-store",
        signal: AbortSignal.timeout(MINT_TIMEOUT_MS),
      }),
    ),
  );
}

/** For tests. */
export const _sessionKeyCacheSize = () => entries.size;
