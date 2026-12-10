import { describe, expect, it } from "vitest";
import { mintShareToken, sharePath, shareSecret, verifyShareToken, SHARE_TTL_MS } from "@/lib/share/link";

const SECRET = "share-test-secret-0123456789abcdef";
const CASE = "case_8f3a21";
const NOW = Date.parse("2026-12-10T09:00:00Z");

describe("share tokens", () => {
  it("round-trips a case id and reports the expiry", () => {
    const { token, expiresAt } = mintShareToken(CASE, SECRET, NOW);
    expect(expiresAt).toBe(NOW + SHARE_TTL_MS);
    expect(verifyShareToken(CASE, token, SECRET, NOW + 1000)).toEqual({ ok: true, expiresAt });
  });

  it("refuses a token minted for another case", () => {
    const { token } = mintShareToken(CASE, SECRET, NOW);
    expect(verifyShareToken("case_other", token, SECRET, NOW + 1000)).toEqual({ ok: false, reason: "signature" });
  });

  it("refuses a token signed with another secret", () => {
    const { token } = mintShareToken(CASE, SECRET, NOW);
    expect(verifyShareToken(CASE, token, "another-secret-0123456789", NOW + 1000)).toEqual({ ok: false, reason: "signature" });
  });

  it("refuses a tampered expiry, which would extend the link", () => {
    const { token } = mintShareToken(CASE, SECRET, NOW);
    const sig = token.slice(token.indexOf(".") + 1);
    expect(verifyShareToken(CASE, `${NOW + 365 * 24 * 3600_000}.${sig}`, SECRET, NOW)).toEqual({ ok: false, reason: "signature" });
  });

  it("expires exactly at the expiry instant", () => {
    const { token, expiresAt } = mintShareToken(CASE, SECRET, NOW);
    expect(verifyShareToken(CASE, token, SECRET, expiresAt - 1).ok).toBe(true);
    expect(verifyShareToken(CASE, token, SECRET, expiresAt)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects missing, empty and malformed tokens", () => {
    for (const bad of [undefined, "", "no-dot", ".sig", "123.", "abc.def"]) {
      expect(verifyShareToken(CASE, bad, SECRET, NOW).ok).toBe(false);
    }
    expect(verifyShareToken(CASE, "123.sig", "", NOW)).toEqual({ ok: false, reason: "malformed" });
  });

  it("encodes the case id and token into a path", () => {
    expect(sharePath("case:a/b", "1.sig")).toBe("/share/case/case%3Aa%2Fb?t=1.sig");
  });
});

describe("shareSecret", () => {
  it("prefers SHARE_SECRET and falls back to the auth secret", () => {
    const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;
    expect(shareSecret(env({ SHARE_SECRET: "s", BETTER_AUTH_SECRET: "b" }))).toBe("s");
    expect(shareSecret(env({ BETTER_AUTH_SECRET: "b" }))).toBe("b");
    expect(shareSecret(env({}))).toBe("");
  });
});
