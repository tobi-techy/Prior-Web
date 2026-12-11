/**
 * The emailed sign-in link must not be the verify GET. Mail scanners open that URL before the
 * person clicks, Better Auth spends the one-time token on the first GET, and the click that follows
 * has nothing left. The email has to land on a page that only continues when the person does.
 */
import { describe, expect, it } from "vitest";
import { continueLink, signInLink, verifyHref } from "@/lib/auth/continue-link";
import { magicLinkEmail } from "@/lib/auth/email";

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

  it("has nothing to continue when the fragment was stripped", () => {
    expect(continueLink("")).toBeNull();
  });
});
