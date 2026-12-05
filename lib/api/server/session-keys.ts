import "server-only";
import { PriorApiError } from "../errors";
import { ProvisionGuestSandboxSchema, ProvisionSessionKeySchema } from "../schemas/provision";

/**
 * Short-lived Prior session keys, one per (user, agent), minted with the console's provision-scoped
 * service key. They live only in this process: never in a response, a log line or the browser.
 *
 * A cached key is reused until less than 20 percent of its life is left, then reminted. Concurrent
 * requests for the same pair share one mint. Sign-out revokes the keys it can still see.
 *
 * A guest gets a sandbox instead of a borrowed key: the API clones the demo agent for this guest and
 * mints a key for the clone, so one guest's approvals never reach another guest or the demo agent.
 */
export interface SessionKey {
  token: string;
  keyId: string;
  /** Epoch ms, from the API's expires_at. */
  expiresAt: number;
}

const TTL_SECONDS = 900;
/** The API closes a guest sandbox an hour after it is created, so the key is asked to match. */
const GUEST_TTL_SECONDS = 3600;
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
function reusable<T extends { expiresAt: number; ttlMs: number }>(entry: T | undefined, now: number): entry is T {
  return !!entry && now < entry.expiresAt - entry.ttlMs * REFRESH_BELOW;
}

function provisionTarget(): { url: string; key: string } {
  const url = (process.env.PRIOR_API_URL ?? "").replace(/\/$/, "");
  const key = process.env.PRIOR_SERVICE_KEY ?? "";
  if (!url || !key) throw new PriorApiError(503, "not_configured", "PRIOR_API_URL and PRIOR_SERVICE_KEY are not set");
  return { url, key };
}

interface Provisioned {
  /** Resolved by the API: a 2xx carries the sandbox, a 202 only means the claim was accepted. */
  status: number;
  raw: unknown;
  mintedAt: number;
}

async function provision(path: string, body: unknown, timeoutMs = MINT_TIMEOUT_MS): Promise<Provisioned> {
  const { url, key } = provisionTarget();
  const mintedAt = Date.now();
  let res: Response;
  try {
    res = await fetch(`${url}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new PriorApiError(502, "upstream_unreachable", "Prior API is unreachable");
  }
  if (!res.ok && res.status !== 202) throw new PriorApiError(res.status, "session_key_refused", "the Prior API did not mint a session key");
  return { status: res.status, raw: await res.json().catch(() => null), mintedAt };
}

function entryOf(parsed: { token: string; key_id: string; expires_at: string }, mintedAt: number): Entry {
  const expiresAt = Date.parse(parsed.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= mintedAt) throw new PriorApiError(502, "bad_body", "the Prior API minted a session key that is already expired");
  return { token: parsed.token, keyId: parsed.key_id, expiresAt, ttlMs: expiresAt - mintedAt };
}

async function mint(accountId: string, agentId: string): Promise<Entry> {
  const { status, raw, mintedAt } = await provision("/v1/provision/session-keys", { account_id: accountId, agent_id: agentId, ttl_seconds: TTL_SECONDS });
  if (status === 202) throw new PriorApiError(502, "unexpected_status", "the Prior API accepted a session key as pending");
  const parsed = ProvisionSessionKeySchema.safeParse(raw);
  if (!parsed.success) throw new PriorApiError(502, "bad_body", "the Prior API answered with an unexpected session key");
  return entryOf(parsed.data, mintedAt);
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

/** A guest's own copy of the demo agent, with the key that acts on it. */
export interface GuestSandbox extends SessionKey {
  agentId: string;
}

/** The sandbox a guest may act on now, or the news that one is still being built. */
export type GuestSandboxState = { state: "ready"; sandbox: GuestSandbox } | { state: "warming" };

interface SandboxEntry extends GuestSandbox {
  ttlMs: number;
}

/**
 * Sandboxes by guest, not by token: the browser's signed guest cookie names the guest, and every
 * cached read is keyed by the sandbox's agent id. A guest whose sandbox was reaped (an hour after it
 * was cloned) is claimed a fresh one.
 *
 * Cloning the demo agent takes the API far longer than a first paint may wait, so a claim is never
 * in front of a render: the click asks once and a 202, a refusal or a slow answer all leave the guest
 * on the read-only demo agent until a poll finds the sandbox ready.
 */
const sandboxes = new Map<string, SandboxEntry>();
const sandboxInflight = new Map<string, Promise<Claimed>>();

/** How long one claim may hold the click. Past it the guest reads the demo agent and polls. */
const CLAIM_WAIT_MS = 3_000;

type Claimed = { ok: true; sandbox: SandboxEntry } | { ok: false };

async function claimSandbox(): Promise<SandboxEntry | null> {
  const { status, raw, mintedAt } = await provision(
    "/v1/provision/guest-sandbox",
    { ttl_seconds: GUEST_TTL_SECONDS },
    CLAIM_WAIT_MS,
  );
  if (status === 202) return null;
  const parsed = ProvisionGuestSandboxSchema.safeParse(raw);
  if (!parsed.success) throw new PriorApiError(502, "bad_body", "the Prior API answered with an unexpected guest sandbox");
  const entry = entryOf(parsed.data, mintedAt);
  return { token: entry.token, keyId: entry.keyId, expiresAt: entry.expiresAt, ttlMs: entry.ttlMs, agentId: parsed.data.agent_id };
}

/** One claim per guest at a time; a failed or pending claim is retried by the next ask. */
function beginClaim(guestId: string): Promise<Claimed> {
  const running = sandboxInflight.get(guestId);
  if (running) return running;
  const pending = claimSandbox()
    .then<Claimed>((sandbox) => {
      if (!sandbox) return { ok: false };
      sandboxes.set(guestId, sandbox);
      if (sandboxes.size > MAX_ENTRIES) sandboxes.delete(sandboxes.keys().next().value!);
      return { ok: true, sandbox };
    })
    .catch<Claimed>(() => ({ ok: false }))
    .finally(() => sandboxInflight.delete(guestId));
  sandboxInflight.set(guestId, pending);
  return pending;
}

const publicSandbox = (s: GuestSandbox): GuestSandbox => ({ token: s.token, keyId: s.keyId, expiresAt: s.expiresAt, agentId: s.agentId });

/**
 * The sandbox behind this guest session if it is ready, otherwise "warming" — and a claim is started
 * in the background so a page that never polls still makes progress.
 */
export function guestSandboxState(guestId: string): GuestSandboxState {
  const hit = sandboxes.get(guestId);
  if (reusable(hit, Date.now())) return { state: "ready", sandbox: publicSandbox(hit) };
  void beginClaim(guestId);
  return { state: "warming" };
}

/** Claims a sandbox at the click, waiting only as long as a warm pool needs to answer. */
export async function claimGuestSandbox(guestId: string): Promise<GuestSandboxState> {
  const hit = sandboxes.get(guestId);
  if (reusable(hit, Date.now())) return { state: "ready", sandbox: publicSandbox(hit) };
  const claimed = await beginClaim(guestId);
  return claimed.ok ? { state: "ready", sandbox: publicSandbox(claimed.sandbox) } : { state: "warming" };
}

/** Drops a guest's sandbox after its key was refused, so the next call claims a fresh one. */
export function forgetGuestSandbox(guestId: string) {
  sandboxes.delete(guestId);
}

/** For tests. */
export const _sessionKeyCacheSize = () => entries.size;
export const _guestSandboxCount = () => sandboxes.size;
