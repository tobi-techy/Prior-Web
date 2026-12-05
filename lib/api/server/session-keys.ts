import "server-only";
import { PriorApiError } from "../errors";
import { ProvisionGuestSandboxPendingSchema, ProvisionGuestSandboxSchema, ProvisionSessionKeySchema } from "../schemas/provision";
import { keepAlive } from "./runtime";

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
  /** The API's own status: a 201 carries the thing, a 202 only means the request was accepted. */
  status: number;
  raw: unknown;
  mintedAt: number;
}

const ok = (status: number) => status >= 200 && status < 300;

async function request(method: "GET" | "POST", path: string, body: unknown, timeoutMs: number): Promise<Provisioned> {
  const { url, key } = provisionTarget();
  const mintedAt = Date.now();
  let res: Response;
  try {
    res = await fetch(`${url}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, ...(body === null ? {} : { "Content-Type": "application/json" }), Accept: "application/json" },
      ...(body === null ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new PriorApiError(502, "upstream_unreachable", "Prior API is unreachable");
  }
  return { status: res.status, raw: await res.json().catch(() => null), mintedAt };
}

function entryOf(parsed: { token: string; key_id: string; expires_at: string }, mintedAt: number): Entry {
  const expiresAt = Date.parse(parsed.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= mintedAt) throw new PriorApiError(502, "bad_body", "the Prior API minted a session key that is already expired");
  return { token: parsed.token, keyId: parsed.key_id, expiresAt, ttlMs: expiresAt - mintedAt };
}

async function mint(accountId: string, agentId: string): Promise<Entry> {
  const { status, raw, mintedAt } = await request(
    "POST",
    "/v1/provision/session-keys",
    { account_id: accountId, agent_id: agentId, ttl_seconds: TTL_SECONDS },
    MINT_TIMEOUT_MS,
  );
  if (status === 202) throw new PriorApiError(502, "unexpected_status", "the Prior API accepted a session key as pending");
  if (!ok(status)) throw new PriorApiError(status, "session_key_refused", "the Prior API did not mint a session key");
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
 * in front of a render. The click asks once: a warm pool answers 201 with the key, an empty one 202
 * with the id of the sandbox it is building. After a 202 the guest reads the read-only demo agent
 * until a poll of `GET /v1/provision/guest-sandbox/{agent_id}` answers 201. Nothing sleeps or loops
 * here: each ask makes at most one call, and the banner's poll is what drives the build forward.
 */
interface Pending {
  agentId: string;
  /** Epoch ms before which polling would only ask the same question again. */
  nextPollAt: number;
  /** Epoch ms the claim was accepted, so a reservation that never lands is dropped. */
  startedAt: number;
}

const sandboxes = new Map<string, SandboxEntry>();
const pending = new Map<string, Pending>();
const sandboxInflight = new Map<string, Promise<Claimed>>();

/** How long one claim may hold the click. Past it the guest reads the demo agent and polls. */
const CLAIM_WAIT_MS = 3_000;
const POLL_TIMEOUT_MS = 2_000;
/** What a pool asks a console to wait between polls when it does not say. */
const DEFAULT_POLL_MS = 1_500;
/** Past this the reservation is presumed pruned and the guest is claimed a fresh sandbox. */
const BUILD_DEADLINE_MS = 180_000;

type Claimed = { ok: true; sandbox: SandboxEntry } | { ok: false };

function settle(guestId: string, sandbox: SandboxEntry): Claimed {
  pending.delete(guestId);
  sandboxes.set(guestId, sandbox);
  if (sandboxes.size > MAX_ENTRIES) sandboxes.delete(sandboxes.keys().next().value!);
  return { ok: true, sandbox };
}

function sandboxOf(parsed: { token: string; key_id: string; expires_at: string; agent_id: string }, mintedAt: number): SandboxEntry {
  const entry = entryOf(parsed, mintedAt);
  return { token: entry.token, keyId: entry.keyId, expiresAt: entry.expiresAt, ttlMs: entry.ttlMs, agentId: parsed.agent_id };
}

function pendingOf(parsed: { agent_id: string; poll_after_ms?: number }, at: number): Pending {
  const poll = parsed.poll_after_ms ?? DEFAULT_POLL_MS;
  return { agentId: parsed.agent_id, nextPollAt: at + poll, startedAt: at };
}

/** Asks for a sandbox: 201 is the key, 202 is the id of one being built. */
async function claim(guestId: string): Promise<Claimed> {
  const { status, raw, mintedAt } = await request("POST", "/v1/provision/guest-sandbox", {}, CLAIM_WAIT_MS);
  if (status === 202) {
    const building = ProvisionGuestSandboxPendingSchema.safeParse(raw);
    if (!building.success) throw new PriorApiError(502, "bad_body", "the Prior API accepted a guest sandbox with no id to poll");
    pending.set(guestId, pendingOf(building.data, mintedAt));
    return { ok: false };
  }
  if (!ok(status)) throw new PriorApiError(status, "session_key_refused", "the Prior API refused to build a guest sandbox");
  const parsed = ProvisionGuestSandboxSchema.safeParse(raw);
  if (!parsed.success) throw new PriorApiError(502, "bad_body", "the Prior API answered with an unexpected guest sandbox");
  return settle(guestId, sandboxOf(parsed.data, mintedAt));
}

/** Still building, the key at last, or gone: a 409 means someone claimed the reserved sandbox. */
async function poll(guestId: string, waiting: Pending): Promise<Claimed> {
  const { status, raw, mintedAt } = await request("GET", `/v1/provision/guest-sandbox/${encodeURIComponent(waiting.agentId)}`, null, POLL_TIMEOUT_MS);
  if (status === 201) {
    const parsed = ProvisionGuestSandboxSchema.safeParse(raw);
    if (!parsed.success) throw new PriorApiError(502, "bad_body", "the Prior API answered with an unexpected guest sandbox");
    return settle(guestId, sandboxOf(parsed.data, mintedAt));
  }
  if (status === 202) {
    const building = ProvisionGuestSandboxPendingSchema.safeParse(raw);
    const poll = building.success && building.data.poll_after_ms ? building.data.poll_after_ms : DEFAULT_POLL_MS;
    pending.set(guestId, { ...waiting, nextPollAt: mintedAt + poll });
    return { ok: false };
  }
  pending.delete(guestId);
  // The reservation was taken between our calls: the pool is warm, so ask once more for a fresh one.
  if (status === 409) return claim(guestId);
  if (!ok(status) && status !== 404) throw new PriorApiError(status, "session_key_refused", "the Prior API refused to hand over a guest sandbox");
  return { ok: false };
}

/** One claim or one poll per guest at a time, whatever asks: the click, the banner, or a retried 401. */
function advance(guestId: string): Promise<Claimed> {
  const running = sandboxInflight.get(guestId);
  if (running) return running;
  const step = (async (): Promise<Claimed> => {
    const waiting = pending.get(guestId);
    if (!waiting) return claim(guestId);
    if (Date.now() - waiting.startedAt > BUILD_DEADLINE_MS) {
      pending.delete(guestId);
      return claim(guestId);
    }
    if (Date.now() < waiting.nextPollAt) return { ok: false };
    return poll(guestId, waiting);
  })()
    .catch<Claimed>(() => ({ ok: false }))
    .finally(() => sandboxInflight.delete(guestId));
  sandboxInflight.set(guestId, step);
  return step;
}

const publicSandbox = (s: GuestSandbox): GuestSandbox => ({ token: s.token, keyId: s.keyId, expiresAt: s.expiresAt, agentId: s.agentId });

/**
 * The sandbox behind this guest session if it is ready, otherwise "warming" — and one claim or poll
 * is started in the background so a page that never polls still makes progress.
 */
export function guestSandboxState(guestId: string): GuestSandboxState {
  const hit = sandboxes.get(guestId);
  if (reusable(hit, Date.now())) return { state: "ready", sandbox: publicSandbox(hit) };
  // On Workers a dangling promise is cancelled with the response; waitUntil keeps the claim running.
  keepAlive(advance(guestId));
  return { state: "warming" };
}

/** Asks for a sandbox at the click: one call, so a warm pool answers in the click's own budget. */
export async function claimGuestSandbox(guestId: string): Promise<GuestSandboxState> {
  const hit = sandboxes.get(guestId);
  if (reusable(hit, Date.now())) return { state: "ready", sandbox: publicSandbox(hit) };
  const claimed = await advance(guestId);
  return claimed.ok ? { state: "ready", sandbox: publicSandbox(claimed.sandbox) } : { state: "warming" };
}

/** Drops a guest's sandbox after its key was refused, so the next call claims a fresh one. */
export function forgetGuestSandbox(guestId: string) {
  sandboxes.delete(guestId);
  pending.delete(guestId);
}

/** For tests. */
export const _sessionKeyCacheSize = () => entries.size;
export const _guestSandboxCount = () => sandboxes.size;
