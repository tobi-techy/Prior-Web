/**
 * Send quotas for magic links: 5 per email address per hour and 20 per client IP per hour.
 *
 * Counters are per process by default; a second instance keeps its own. When the deployment binds a
 * KV namespace (`AUTH_KV`), `consumeShared` keeps one fixed-window counter per email and IP in it,
 * so every isolate counts the same sends. KV is eventually consistent, so it raises the real
 * ceiling rather than enforcing an exact number; Better Auth's own per-IP limiter still guards the
 * send and verify endpoints in-process.
 */

export interface Quota {
  max: number;
  windowMs: number;
}

export const EMAIL_QUOTA: Quota = { max: 5, windowMs: 60 * 60_000 };
export const IP_QUOTA: Quota = { max: 20, windowMs: 60 * 60_000 };

export type Verdict =
  { allowed: true } | { allowed: false; scope: "email" | "ip"; retryAfterSeconds: number };

/** The KV-shaped store shared counters live in. Small on purpose, so a test can pass a Map. */
export interface CounterStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

const MAX_TRACKED_KEYS = 10_000;

export class MagicLinkQuota {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly emailQuota: Quota = EMAIL_QUOTA,
    private readonly ipQuota: Quota = IP_QUOTA,
  ) {}

  /** Records one send for the email and the IP together, and refuses it if either is over quota. */
  consume(email: string, ip: string | null): Verdict {
    const at = this.now();
    const emailKey = `email:${normaliseEmail(email)}`;
    const ipKey = ip ? `ip:${ip}` : null;
    const checks: Array<{ key: string; scope: "email" | "ip"; quota: Quota }> = [
      { key: emailKey, scope: "email", quota: this.emailQuota },
      ...(ipKey ? [{ key: ipKey, scope: "ip" as const, quota: this.ipQuota }] : []),
    ];

    for (const check of checks) {
      const recent = this.recent(check.key, at, check.quota.windowMs);
      if (recent.length >= check.quota.max) {
        const oldest = recent[0]!;
        return {
          allowed: false,
          scope: check.scope,
          retryAfterSeconds: Math.max(1, Math.ceil((oldest + check.quota.windowMs - at) / 1000)),
        };
      }
    }

    for (const check of checks) {
      const recent = this.recent(check.key, at, check.quota.windowMs);
      recent.push(at);
      this.hits.set(check.key, recent);
    }
    this.trim();
    return { allowed: true };
  }

  /**
   * The same verdict, counted in a shared store when one is available. Falls back to the in-process
   * counters when there is no store, and fails open on a store error: a KV outage must not lock
   * people out of sign-in.
   */
  async consumeShared(email: string, ip: string | null, store?: CounterStore): Promise<Verdict> {
    if (!store) return this.consume(email, ip);
    const at = this.now();
    const checks: Array<{ key: string; scope: "email" | "ip"; quota: Quota }> = [
      { key: `email:${normaliseEmail(email)}`, scope: "email", quota: this.emailQuota },
      ...(ip ? [{ key: `ip:${ip}`, scope: "ip" as const, quota: this.ipQuota }] : []),
    ];

    const counts = await Promise.all(checks.map((c) => this.sharedCount(store, c.key, c.quota.windowMs, at)));
    for (let i = 0; i < checks.length; i++) {
      const check = checks[i]!;
      if ((counts[i] ?? 0) >= check.quota.max) {
        const elapsed = at % check.quota.windowMs;
        return {
          allowed: false,
          scope: check.scope,
          retryAfterSeconds: Math.max(1, Math.ceil((check.quota.windowMs - elapsed) / 1000)),
        };
      }
    }

    await Promise.all(checks.map((c) => this.sharedBump(store, c.key, c.quota.windowMs, at)));
    return { allowed: true };
  }

  /** One fixed-window key per quota and window, so expiry is the window's own end. */
  private windowKey(key: string, windowMs: number, at: number): string {
    return `magiclink:${key}:${Math.floor(at / windowMs)}`;
  }

  private async sharedCount(store: CounterStore, key: string, windowMs: number, at: number): Promise<number> {
    try {
      const raw = await store.get(this.windowKey(key, windowMs, at));
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  }

  private async sharedBump(store: CounterStore, key: string, windowMs: number, at: number): Promise<void> {
    try {
      const k = this.windowKey(key, windowMs, at);
      const raw = await store.get(k);
      const next = (Number.isFinite(Number(raw)) ? Number(raw) : 0) + 1;
      await store.put(k, String(next), { expirationTtl: Math.ceil(windowMs / 1000) + 60 });
    } catch {
      /* failed open: the in-process limiter and Better Auth still apply */
    }
  }

  /** For tests and the file transport diagnostics. */
  size() {
    return this.hits.size;
  }

  private recent(key: string, at: number, windowMs: number): number[] {
    const kept = (this.hits.get(key) ?? []).filter((t) => at - t < windowMs);
    if (kept.length) this.hits.set(key, kept);
    else this.hits.delete(key);
    return kept;
  }

  private trim() {
    while (this.hits.size > MAX_TRACKED_KEYS) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) return;
      this.hits.delete(oldest);
    }
  }
}

export const normaliseEmail = (email: string) => email.trim().toLowerCase();

export const magicLinkQuota = new MagicLinkQuota();

/** The client address as the hosting proxy set it. Null when no proxy header is present. */
export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || null;
}
