import { afterEach, describe, expect, it, vi } from "vitest";
import { authMode, entryHref, safeNextPath, signInUrl } from "@/lib/auth/mode";
import { decide } from "@/lib/auth/middleware-policy";
import { COOKIE_PREFIX } from "@/lib/auth/constants";

afterEach(() => vi.unstubAllEnvs());

describe("auth mode", () => {
  it("is single unless AUTH_MODE is exactly multi", () => {
    vi.stubEnv("AUTH_MODE", "");
    expect(authMode()).toBe("single");
    vi.stubEnv("AUTH_MODE", "MULTI");
    expect(authMode()).toBe("single");
    vi.stubEnv("AUTH_MODE", "multi");
    expect(authMode()).toBe("multi");
  });

  it("sends a start link straight to the console when there are no accounts", () => {
    vi.stubEnv("AUTH_MODE", "");
    expect(entryHref()).toBe("/console/overview");
    vi.stubEnv("AUTH_MODE", "multi");
    expect(entryHref()).toBe("/sign-up");
  });

  it("only accepts a path on this site as the next destination", () => {
    expect(safeNextPath("/console/cases?limit=10")).toBe("/console/cases?limit=10");
    expect(safeNextPath([" /console/keys "])).toBe("/console/overview");
    expect(safeNextPath("/console/keys")).toBe("/console/keys");
    expect(safeNextPath("https://phish.test/console")).toBe("/console/overview");
    expect(safeNextPath("//phish.test/console")).toBe("/console/overview");
    expect(safeNextPath("/\\phish.test")).toBe("/console/overview");
    expect(safeNextPath(undefined)).toBe("/console/overview");
  });

  it("keeps the page a visitor asked for in the sign-in link", () => {
    expect(signInUrl("/console/cases?limit=10")).toBe("/sign-in?next=%2Fconsole%2Fcases%3Flimit%3D10");
  });
});

describe("middleware policy", () => {
  const multi = { mode: "multi" as const };
  const single = { mode: "single" as const };

  it("leaves every request alone in single mode, even without a session", () => {
    expect(decide({ pathname: "/console/overview", hasSessionCookie: false, ...single })).toEqual({
      type: "next",
    });
    expect(decide({ pathname: "/api/prior/v1/cases", hasSessionCookie: false, ...single })).toEqual({
      type: "next",
    });
  });

  it("lets a request with a session cookie through in multi mode", () => {
    expect(decide({ pathname: "/console/overview", hasSessionCookie: true, ...multi })).toEqual({
      type: "next",
    });
    expect(decide({ pathname: "/api/prior/v1/cases", hasSessionCookie: true, ...multi })).toEqual({
      type: "next",
    });
  });

  it("answers the Prior proxy with 401 rather than a redirect", () => {
    expect(
      decide({ pathname: "/api/prior/v1/cases", search: "?limit=10", hasSessionCookie: false, ...multi }),
    ).toEqual({ type: "unauthorized" });
  });

  it("sends console and onboarding pages to sign-in with the page they wanted", () => {
    expect(
      decide({ pathname: "/console/check-backs", search: "?tab=open", hasSessionCookie: false, ...multi }),
    ).toEqual({
      type: "redirect",
      location: "/sign-in?next=%2Fconsole%2Fcheck-backs%3Ftab%3Dopen",
    });
    expect(decide({ pathname: "/onboarding", hasSessionCookie: false, ...multi })).toEqual({
      type: "redirect",
      location: "/sign-in?next=%2Fonboarding",
    });
  });

  it("does not treat a longer path with the same prefix as a console route", () => {
    expect(decide({ pathname: "/consoles", hasSessionCookie: false, ...multi })).toEqual({ type: "next" });
    expect(decide({ pathname: "/api/priors", hasSessionCookie: false, ...multi })).toEqual({ type: "next" });
    expect(decide({ pathname: "/sign-in", hasSessionCookie: false, ...multi })).toEqual({ type: "next" });
  });

  it("names the cookie the way Better Auth issues it", () => {
    expect(COOKIE_PREFIX).toBe("prior");
  });
});
