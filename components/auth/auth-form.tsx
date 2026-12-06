"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { AUTH_COPY, linkReducer, plainAuthError, resendIn, type AuthIntent, type LinkState } from "@/lib/auth/magic-link";
import { GuestButton } from "./guest-button";
import { GitHubButton } from "./oauth-buttons";

/** Asks Better Auth for a magic link. New accounts land on setup; returning ones on where they were going. */
export async function requestLink(email: string, intent: AuthIntent, next: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await authClient.signIn.magicLink({
    email,
    callbackURL: next,
    newUserCallbackURL: "/onboarding",
    errorCallbackURL: intent === "sign-up" ? "/sign-up" : "/sign-in",
  });
  return error ? { ok: false, message: plainAuthError(error.message, error.status) } : { ok: true };
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/**
 * Sign in and sign up are one form: with a magic link both just send an email. The intent only
 * changes the copy and the link to the other page. GitHub and guest appear only when configured.
 */
export function AuthForm({
  intent,
  next,
  github,
  guest,
  initial,
  send = requestLink,
}: {
  intent: AuthIntent;
  next: string;
  github: boolean;
  guest: boolean;
  /** Previews and tests start the form in a given state. */
  initial?: LinkState;
  send?: typeof requestLink;
}) {
  const copy = AUTH_COPY[intent];
  const [state, dispatch] = useReducer(linkReducer, initial ?? { phase: "idle", email: "" });
  const now = useNow(state.phase === "sent");
  const wait = state.phase === "sent" ? resendIn(state.sentAt, now) : 0;

  const submit = async (email: string) => {
    const res = await send(email.trim(), intent, next);
    if (res.ok) dispatch({ type: "sent", at: Date.now() });
    else dispatch({ type: "failed", message: res.message });
  };

  if (state.phase === "sent") {
    return (
      <div className="au-form">
        <div className="au-form__head" role="status">
          <h1 className="au-title">Check your inbox</h1>
          <p className="au-sub">{copy.sentLine(state.email)}</p>
        </div>
        <div className="au-sent">
          <button
            type="button"
            className="au-btn au-block"
            disabled={wait > 0}
            onClick={() => {
              dispatch({ type: "send" });
              void submit(state.email);
            }}
          >
            {wait > 0 ? (
              <>
                Resend in <span className="au-mono">{wait}s</span>
              </>
            ) : (
              "Resend the link"
            )}
          </button>
          <button type="button" className="au-quiet" onClick={() => dispatch({ type: "change-email" })}>
            Use a different email
          </button>
        </div>
        <p className="au-hint au-sent__tip">Nothing after a minute? Check spam, or search your inbox for &ldquo;Prior&rdquo;.</p>
      </div>
    );
  }

  const sending = state.phase === "sending";
  const error = state.phase === "error" ? state.message : "";

  return (
    <div className="au-form">
      <div className="au-form__head">
        <h1 className="au-title">{copy.title}</h1>
        <p className="au-sub">{copy.sub}</p>
      </div>

      {github ? (
        <>
          <GitHubButton next={next} onError={(message) => dispatch({ type: "failed", message })} />
          <p className="au-or">or</p>
        </>
      ) : null}

      <form
        noValidate
        className="au-email"
        onSubmit={(e) => {
          e.preventDefault();
          const after = linkReducer(state, { type: "send" });
          dispatch({ type: "send" });
          if (after.phase === "sending") void submit(after.email);
        }}
      >
        <div className="au-field">
          <label className="au-label" htmlFor={`${intent}-email`}>
            Email
          </label>
          <input
            className="au-input"
            id={`${intent}-email`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="you@company.com"
            value={state.email}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${intent}-err` : undefined}
            onChange={(e) => dispatch({ type: "edit", email: e.target.value })}
            required
          />
          {error ? (
            <p className="au-error" id={`${intent}-err`} role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <button className="au-btn au-btn--primary au-block" type="submit" disabled={sending}>
          {sending ? "Sending the link…" : copy.submit}
        </button>
      </form>

      {guest ? <GuestButton /> : null}

      <p className="au-foot">
        {copy.switchPrompt}{" "}
        <Link className="au-link" href={next === "/console/overview" ? copy.switchHref : `${copy.switchHref}?next=${encodeURIComponent(next)}`}>
          {copy.switchLabel}
        </Link>
      </p>
    </div>
  );
}
