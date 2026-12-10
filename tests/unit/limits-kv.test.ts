import { describe, expect, it } from "vitest";
import { MagicLinkQuota, type CounterStore } from "@/lib/auth/limits";

/** A KV stand-in: string values, no expiry (the window key itself changes each window). */
function fakeStore(): CounterStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    async get(k) {
      return map.get(k) ?? null;
    },
    async put(k, v) {
      map.set(k, v);
    },
  };
}

const MIN = 60_000;
const HOUR = 60 * MIN;

describe("shared quota", () => {
  it("counts per email across calls and refuses the sixth link in the hour", async () => {
    const store = fakeStore();
    const quota = new MagicLinkQuota(() => Date.parse("2026-12-10T09:00:00Z"));
    for (let i = 0; i < 5; i++) expect((await quota.consumeShared("a@b.co", "1.2.3.4", store)).allowed).toBe(true);
    const denied = await quota.consumeShared("a@b.co", "1.2.3.4", store);
    expect(denied.allowed).toBe(false);
    if (!denied.allowed) {
      expect(denied.scope).toBe("email");
      expect(denied.retryAfterSeconds).toBeGreaterThan(0);
    }
  });

  it("does not charge the email quota for a different address", async () => {
    const store = fakeStore();
    const quota = new MagicLinkQuota(() => Date.parse("2026-12-10T09:00:00Z"));
    for (let i = 0; i < 5; i++) await quota.consumeShared("a@b.co", null, store);
    expect((await quota.consumeShared("c@d.co", null, store)).allowed).toBe(true);
  });

  it("counts per IP and refuses the 21st in the hour", async () => {
    const store = fakeStore();
    let now = Date.parse("2026-12-10T09:00:00Z");
    const quota = new MagicLinkQuota(() => now);
    for (let i = 0; i < 20; i++) {
      expect((await quota.consumeShared(`u${i}@b.co`, "9.9.9.9", store)).allowed).toBe(true);
      now += 1000;
    }
    const denied = await quota.consumeShared("new@b.co", "9.9.9.9", store);
    expect(denied.allowed).toBe(false);
    if (!denied.allowed) expect(denied.scope).toBe("ip");
  });

  it("forgets the old window after an hour", async () => {
    const store = fakeStore();
    let now = Date.parse("2026-12-10T09:00:00Z");
    const quota = new MagicLinkQuota(() => now);
    for (let i = 0; i < 5; i++) await quota.consumeShared("a@b.co", null, store);
    expect((await quota.consumeShared("a@b.co", null, store)).allowed).toBe(false);
    now += HOUR;
    expect((await quota.consumeShared("a@b.co", null, store)).allowed).toBe(true);
  });

  it("falls back to the in-process counters when no store is bound", async () => {
    const quota = new MagicLinkQuota(() => Date.parse("2026-12-10T09:00:00Z"));
    for (let i = 0; i < 5; i++) expect((await quota.consumeShared("a@b.co", null)).allowed).toBe(true);
    expect((await quota.consumeShared("a@b.co", null)).allowed).toBe(false);
  });

  it("fails open when the store throws, so a KV outage does not block sign-in", async () => {
    const broken: CounterStore = {
      async get() {
        throw new Error("kv down");
      },
      async put() {
        throw new Error("kv down");
      },
    };
    const quota = new MagicLinkQuota(() => Date.parse("2026-12-10T09:00:00Z"));
    expect((await quota.consumeShared("a@b.co", "1.2.3.4", broken)).allowed).toBe(true);
  });
});
