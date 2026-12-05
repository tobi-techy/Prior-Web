/**
 * Send quotas for magic links: 5 per email address per hour and 20 per client IP per hour.
 * Counters live in this process; a second instance keeps its own, so the effective ceiling is
 * per instance. Better Auth's own rate limiter also counts requests per IP on the send and verify
 * endpoints (lib/auth/server.ts), so a burst is stopped there too.
 */

export interface Quota {
  max: number;
  windowMs: number;
}

export const EMAIL_QUOTA: Quota = { max: 5, windowMs: 60 * 60_000 };
export const IP_QUOTA: Quota = { max: 20, windowMs: 60 * 60_000 };

export type Verdict =
  { allowed: true } | { allowed: false; scope: "email" | "ip"; retryAfterSeconds: number };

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
