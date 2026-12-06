import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthForm } from "@/components/auth/auth-form";
import { AUTH_COPY, RESEND_COOLDOWN_S, linkReducer, plainAuthError, resendIn, type LinkState } from "@/lib/auth/magic-link";

const render = (props: Partial<Parameters<typeof AuthForm>[0]> = {}) =>
  renderToStaticMarkup(createElement(AuthForm, { intent: "sign-in", next: "/console/overview", github: false, guest: false, ...props }));

describe("magic link states", () => {
  it("goes idle, sending, sent", () => {
    let s: LinkState = { phase: "idle", email: "" };
    s = linkReducer(s, { type: "edit", email: " tobi@northline.xyz " });
    s = linkReducer(s, { type: "send" });
    expect(s).toEqual({ phase: "sending", email: "tobi@northline.xyz" });
    expect(linkReducer(s, { type: "send" })).toBe(s);
    s = linkReducer(s, { type: "sent", at: 1000 });
    expect(s).toEqual({ phase: "sent", email: "tobi@northline.xyz", sentAt: 1000 });
    expect(linkReducer(s, { type: "change-email" })).toEqual({ phase: "idle", email: "tobi@northline.xyz" });
  });

  it("refuses an address that is not one, without sending", () => {
    const s = linkReducer({ phase: "idle", email: "tobi@" }, { type: "send" });
    expect(s).toMatchObject({ phase: "error", message: "Enter a full email address, like you@company.com." });
  });

  it("holds Resend for the cooldown", () => {
    expect(resendIn(0, 0)).toBe(RESEND_COOLDOWN_S);
    expect(resendIn(0, 12_400)).toBe(18);
    expect(resendIn(0, RESEND_COOLDOWN_S * 1000)).toBe(0);
  });

  it("turns server errors into plain sentences", () => {
    expect(plainAuthError("Too many requests", 429)).toBe("Too many links asked for. Wait a minute, then try again.");
    expect(plainAuthError("Invalid email")).toBe("That email address does not look right. Check it and send again.");
    expect(plainAuthError(undefined)).toBe("We could not send the link. Check your connection and send again.");
  });
});

describe("the form", () => {
  it("signs in by email, and shows GitHub and guest only when configured", () => {
    const html = render();
    expect(html).toContain(AUTH_COPY["sign-in"].title);
    expect(html).toContain("Email me a sign-in link");
    expect(html).not.toContain("GitHub");
    expect(html).not.toContain("sample agent");
    const all = render({ github: true, guest: true });
    expect(all).toContain("Continue with GitHub");
    expect(all).toContain("Try it with a sample agent");
  });

  it("differs from sign up only in copy and the link across", () => {
    const up = render({ intent: "sign-up" });
    expect(up).toContain("Create your Prior account");
    expect(up).toContain('href="/sign-in"');
    expect(render()).toContain('href="/sign-up"');
    expect(render({ next: "/console/cases" })).toContain('href="/sign-up?next=%2Fconsole%2Fcases"');
  });

  it("shows the check-inbox state with the address and a held Resend", () => {
    const html = render({ initial: { phase: "sent", email: "tobi@northline.xyz", sentAt: Date.now() } });
    expect(html).toContain("Check your inbox");
    expect(html).toContain("tobi@northline.xyz");
    expect(html).toMatch(/Resend in <span class="au-mono">(30|29)s<\/span>/);
    expect(html).toContain("Use a different email");
  });

  it("shows sending and error states", () => {
    expect(render({ initial: { phase: "sending", email: "a@b.co" } })).toContain("Sending the link…");
    const err = render({ initial: { phase: "error", email: "a@b", message: "Enter a full email address, like you@company.com." } });
    expect(err).toContain('role="alert"');
    expect(err).toContain('aria-invalid="true"');
  });
});
