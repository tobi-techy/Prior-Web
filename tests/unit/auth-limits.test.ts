import { describe, expect, it } from "vitest";
import { MagicLinkQuota, clientIp, normaliseEmail } from "@/lib/auth/limits";

const HOUR = 60 * 60_000;

describe("magic link quota", () => {
  it("allows five links an hour to one address and refuses the sixth", () => {
    const quota = new MagicLinkQuota(() => 0);
    for (let i = 0; i < 5; i++)
      expect(quota.consume("tobi@northline.xyz", "1.2.3.4")).toEqual({ allowed: true });
    const refused = quota.consume("tobi@northline.xyz", "1.2.3.4");
    expect(refused.allowed).toBe(false);
    expect(refused).toMatchObject({ scope: "email", retryAfterSeconds: 3600 });
  });

  it("counts an address case-insensitively and around whitespace", () => {
    const quota = new MagicLinkQuota(() => 0);
    for (let i = 0; i < 5; i++) quota.consume(" Tobi@Northline.xyz ", `10.0.0.${i}`);
    expect(quota.consume("tobi@northline.xyz", "10.9.9.9").allowed).toBe(false);
    expect(normaliseEmail("  A@B.co ")).toBe("a@b.co");
  });

  it("allows twenty links an hour from one address across different emails", () => {
    const quota = new MagicLinkQuota(() => 0);
    for (let i = 0; i < 20; i++)
      expect(quota.consume(`user${i}@northline.xyz`, "1.2.3.4").allowed).toBe(true);
    expect(quota.consume("user20@northline.xyz", "1.2.3.4")).toMatchObject({ allowed: false, scope: "ip" });
  });

  it("opens the window again once an hour has passed", () => {
    let now = 0;
    const quota = new MagicLinkQuota(() => now);
    for (let i = 0; i < 5; i++) quota.consume("tobi@northline.xyz", "1.2.3.4");
    now = HOUR - 1;
    expect(quota.consume("tobi@northline.xyz", "1.2.3.4").allowed).toBe(false);
    now = HOUR;
    expect(quota.consume("tobi@northline.xyz", "1.2.3.4").allowed).toBe(true);
  });

  it("does not spend the email budget when the IP is already over quota", () => {
    const quota = new MagicLinkQuota(() => 0);
    for (let i = 0; i < 20; i++) quota.consume(`person${i}@northline.xyz`, "1.2.3.4");
    expect(quota.consume("fresh@northline.xyz", "1.2.3.4").allowed).toBe(false);
    expect(quota.consume("fresh@northline.xyz", "5.6.7.8").allowed).toBe(true);
  });

  it("still enforces the email quota when no client address is known", () => {
    const quota = new MagicLinkQuota(() => 0);
    for (let i = 0; i < 5; i++) quota.consume("tobi@northline.xyz", null);
    expect(quota.consume("tobi@northline.xyz", null).allowed).toBe(false);
    expect(quota.consume("other@northline.xyz", null).allowed).toBe(true);
  });
});

describe("client address", () => {
  const headers = (init: Record<string, string>) =>
    new Request("http://console.test/api/auth/sign-in/magic-link", { headers: init });

  it("takes the first hop from x-forwarded-for", () => {
    expect(clientIp(headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip and then to nothing", () => {
    expect(clientIp(headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientIp(headers({}))).toBeNull();
  });
});
