/**
 * The emailed sign-in link must not be the verify GET. Mail scanners open that URL before the
 * person clicks, Better Auth spends the one-time token on the first GET, and the click that follows
 * has nothing left. The email has to land on a page that only continues when the person does.
 */
import { describe, expect, it } from "vitest";
import { continueLink, continueView, signInLink, verifyHref } from "@/lib/auth/continue-link";
import { magicLinkEmail } from "@/lib/auth/email";
import { signInNotice } from "@/lib/auth/magic-link";

describe("magic-link email", () => {
  it("points the person at a continue page, not the verify GET a scanner spends", () => {
    const verify =
      "https://prior.dev/api/auth/magic-link/verify?token=one-time&callbackURL=%2Fconsole%2Foverview";
    const message = magicLinkEmail({ to: "ada@northline.xyz", url: verify });

    expect(message.text).toContain("https://prior.dev/sign-in/continue#token=one-time");
    expect(message.text).toContain("callbackURL=%2Fconsole%2Foverview");
    expect(message.text).not.toContain("?token=");
    expect(message.text).not.toContain("/api/auth/magic-link/verify");
    expect(message.html).not.toContain("/api/auth/magic-link/verify");
    expect(message.html).toContain("Sign in to Prior");
  });

  it("keeps a link that is not a verify URL unchanged", () => {
    const url = "https://prior.dev/console/overview";
    expect(magicLinkEmail({ to: "ada@northline.xyz", url }).text).toContain(url);
  });
});

describe("the continue page", () => {
  it("rebuilds the verify URL from the fragment a fetch never receives", () => {
    const emailed = signInLink(
      "https://prior.dev/api/auth/magic-link/verify?token=one-time&callbackURL=%2Fconsole%2Foverview&newUserCallbackURL=%2Fonboarding",
    );
    const fetched = new URL(emailed);
    expect(fetched.pathname).toBe("/sign-in/continue");
    expect(fetched.search).toBe("");

    const link = continueLink(fetched.hash);
    expect(link).not.toBeNull();
    expect(verifyHref(link!)).toBe(
      "/api/auth/magic-link/verify?token=one-time&callbackURL=%2Fconsole%2Foverview&newUserCallbackURL=%2Fonboarding",
    );
    expect(fetched.href.split("#")[0]).not.toContain("token");
  });

  it("reads the fragment without following the verify URL", () => {
    const emailed = signInLink(
      "https://prior.dev/api/auth/magic-link/verify?token=one-time&callbackURL=%2Fconsole%2Foverview",
    );
    expect(continueView(new URL(emailed).hash)).toEqual({
      phase: "ready",
      href: "/api/auth/magic-link/verify?token=one-time&callbackURL=%2Fconsole%2Foverview",
    });
    expect(continueView("")).toEqual({ phase: "incomplete" });
  });
});

describe("a spent sign-in link", () => {
  it("says the link was used or has expired, and never repeats the description", () => {
    expect(signInNotice("INVALID_TOKEN")).toBe(
      "That sign-in link was already used, or it has expired. Ask for a new one.",
    );
    expect(signInNotice(["INVALID_TOKEN"])).toContain("already used");
    expect(signInNotice(undefined)).toBeNull();
    expect(signInNotice("access_denied")).toBeNull();
    const notice = signInNotice("INVALID_TOKEN");
    expect(notice).not.toContain("token");
  });
});
