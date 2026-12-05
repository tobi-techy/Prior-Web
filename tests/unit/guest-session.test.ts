import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guestEnabled } from "@/lib/auth/guest-cookie";
import { guestIdFrom, mintGuestCookieValue } from "@/lib/auth/guest";
import { decide } from "@/lib/auth/middleware-policy";
import { guestAllows } from "@/lib/api/proxy/policy";

const SECRET = "unit-test-secret-that-is-long-enough";
const OTHER = "another-secret-that-is-long-enough";

beforeEach(() => vi.stubEnv("BETTER_AUTH_SECRET", SECRET));
afterEach(() => vi.unstubAllEnvs());

describe("guest cookie", () => {
  it("is off unless GUEST_MODE is exactly on", () => {
    vi.stubEnv("GUEST_MODE", "");
    expect(guestEnabled()).toBe(false);
    vi.stubEnv("GUEST_MODE", "ON");
    expect(guestEnabled()).toBe(false);
    vi.stubEnv("GUEST_MODE", "on");
    expect(guestEnabled()).toBe(true);
  });

  it("proves the id it signed and nothing else", () => {
    const value = mintGuestCookieValue();
    const id = guestIdFrom(value);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(guestIdFrom(undefined)).toBeNull();
    expect(guestIdFrom("")).toBeNull();
    expect(guestIdFrom("no-signature-here")).toBeNull();
    expect(guestIdFrom(`${id}x.${value.split(".")[1]}`)).toBeNull();
    expect(guestIdFrom(`${id}.`)).toBeNull();
    expect(guestIdFrom(value, OTHER)).toBeNull();
  });

  it("needs a secret to sign with", () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    expect(() => mintGuestCookieValue()).toThrow(/BETTER_AUTH_SECRET/);
    expect(guestIdFrom("gst.nope")).toBeNull();
  });
});

describe("middleware policy with a guest", () => {
  const multi = { mode: "multi" as const };

  it("lets a guest into the console and the proxy", () => {
    for (const pathname of ["/console", "/console/overview", "/console/keys", "/api/prior/v1/overview"]) {
      expect(decide({ pathname, hasSessionCookie: false, hasGuestCookie: true, guestEnabled: true, ...multi })).toEqual({ type: "next" });
    }
  });

  it("keeps a guest out of onboarding, into the demo", () => {
    expect(decide({ pathname: "/onboarding", hasSessionCookie: false, hasGuestCookie: true, guestEnabled: true, ...multi })).toEqual({
      type: "redirect",
      location: "/console/overview",
    });
  });

  it("ignores the guest cookie when guest mode is off", () => {
    expect(decide({ pathname: "/console/overview", hasSessionCookie: false, hasGuestCookie: true, guestEnabled: false, ...multi })).toEqual({
      type: "redirect",
      location: "/sign-in?next=%2Fconsole%2Foverview",
    });
    expect(decide({ pathname: "/api/prior/v1/cases", hasSessionCookie: false, hasGuestCookie: true, guestEnabled: false, ...multi })).toEqual({
      type: "unauthorized",
    });
  });

  it("is unchanged for everyone else", () => {
    expect(decide({ pathname: "/console/overview", hasSessionCookie: true, hasGuestCookie: true, guestEnabled: true, ...multi })).toEqual({ type: "next" });
    expect(decide({ pathname: "/console/overview", hasSessionCookie: false, hasGuestCookie: false, guestEnabled: true, ...multi })).toEqual({
      type: "redirect",
      location: "/sign-in?next=%2Fconsole%2Foverview",
    });
  });
});

describe("what a guest proxy call may ask for", () => {
  it("allows every allowed read, recall and the rule gate", () => {
    for (const [method, path] of [
      ["GET", "/v1/overview"],
      ["GET", "/v1/cases/c_1"],
      ["GET", "/v1/keys"],
      ["GET", "/v1/subjects"],
      ["POST", "/v1/recall"],
      ["POST", "/v1/rules/R-14/approve"],
      ["POST", "/v1/rules/R-14/pause"],
      ["POST", "/v1/rules/R-14/reject"],
    ] as const) {
      expect(guestAllows(method, path)).toBe(true);
    }
  });

  it("refuses every other write", () => {
    for (const path of ["/v1/keys", "/v1/keys/key_1/revoke", "/v1/cases/c_1/replay", "/v1/rules/R-14", "/v1/rules/R-14/retire"]) {
      expect(guestAllows("POST", path)).toBe(false);
    }
  });
});
