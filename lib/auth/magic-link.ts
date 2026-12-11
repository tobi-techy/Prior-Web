/**
 * The email sign-in form's states, kept apart from React so they are unit-testable. Sign in and sign
 * up share one form: with a magic link the only difference is the copy and where a new account lands.
 */

import { MAGIC_LINK_TTL_SECONDS } from "./constants";

export type AuthIntent = "sign-in" | "sign-up";

export type LinkState =
  | { phase: "idle"; email: string }
  | { phase: "sending"; email: string }
  | { phase: "sent"; email: string; sentAt: number }
  | { phase: "error"; email: string; message: string };

export type LinkEvent =
  | { type: "edit"; email: string }
  | { type: "send" }
  | { type: "sent"; at: number }
  | { type: "failed"; message: string }
  | { type: "change-email" };

const LINK_MINUTES = Math.round(MAGIC_LINK_TTL_SECONDS / 60);

/** Seconds before the same address can ask for another link. Better Auth also rate-limits the route. */
export const RESEND_COOLDOWN_S = 30;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const looksLikeEmail = (value: string) => EMAIL.test(value.trim());

export function linkReducer(state: LinkState, event: LinkEvent): LinkState {
  switch (event.type) {
    case "edit":
      return state.phase === "sending" ? state : { phase: "idle", email: event.email };
    case "send":
      if (state.phase === "sending") return state;
      if (!looksLikeEmail(state.email)) return { phase: "error", email: state.email, message: "Enter a full email address, like you@company.com." };
      return { phase: "sending", email: state.email.trim() };
    case "sent":
      return { phase: "sent", email: state.email, sentAt: event.at };
    case "failed":
      return { phase: "error", email: state.email, message: event.message };
    case "change-email":
      return { phase: "idle", email: state.email };
  }
}

/** Whole seconds left before Resend is allowed again; 0 means now. */
export function resendIn(sentAt: number, now: number, cooldownS = RESEND_COOLDOWN_S): number {
  return Math.max(0, Math.ceil((sentAt + cooldownS * 1000 - now) / 1000));
}

/** Copy for each intent. Everything else about the two pages is the same form. */
export const AUTH_COPY: Record<
  AuthIntent,
  { title: string; sub: string; submit: string; sentLine: (email: string) => string; switchPrompt: string; switchLabel: string; switchHref: string }
> = {
  "sign-in": {
    title: "Sign in to Prior",
    sub: "We email you a link. No password to remember.",
    submit: "Email me a sign-in link",
    sentLine: (email) => `Open the link we sent to ${email} to sign in. It works once and expires in ${LINK_MINUTES} minutes.`,
    switchPrompt: "New to Prior?",
    switchLabel: "Create an account",
    switchHref: "/sign-up",
  },
  "sign-up": {
    title: "Create your Prior account",
    sub: "One email address, no password. We send a link to finish.",
    submit: "Email me a link to start",
    sentLine: (email) => `Open the link we sent to ${email} to finish creating your account. It works once and expires in ${LINK_MINUTES} minutes.`,
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in",
    switchHref: "/sign-in",
  },
};

/**
 * What the sign-in page says when the verify step sends the person back. Only a known code is
 * turned into a sentence: the description Better Auth appends is not shown, because it can carry
 * the token.
 */
export function signInNotice(error: string | string[] | undefined): string | null {
  if ((Array.isArray(error) ? error[0] : error) !== "INVALID_TOKEN") return null;
  return "That sign-in link was already used, or it has expired. Ask for a new one.";
}

/** Messages Better Auth sends back are developer copy; these are the ones a person should read. */
export function plainAuthError(message: string | undefined, status?: number): string {
  if (status === 429 || /too many/i.test(message ?? "")) return "Too many links asked for. Wait a minute, then try again.";
  if (/email/i.test(message ?? "") && /invalid/i.test(message ?? "")) return "That email address does not look right. Check it and send again.";
  return "We could not send the link. Check your connection and send again.";
}
