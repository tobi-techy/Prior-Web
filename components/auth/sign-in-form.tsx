"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { GuestButton } from "./guest-button";
import { OAuthButtons } from "./oauth-buttons";

type Phase = "idle" | "sending" | "sent" | "error";

export function SignInForm({ next, github, guest }: { next: string; github: boolean; guest: boolean }) {
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");

  async function sendLink(event: React.FormEvent) {
    event.preventDefault();
    setPhase("sending");
    const { error } = await authClient.signIn.magicLink({
      email: email.trim(),
      callbackURL: next,
      errorCallbackURL: "/sign-in",
    });
    if (error) {
      setMessage(error.message || "We could not send that link. Try again.");
      setPhase("error");
      return;
    }
    setPhase("sent");
  }

  return (
    <>
      <form className="au-form" noValidate onSubmit={sendLink}>
      <div className="au-form__head">
        <h1 className="au-title">Sign in to Prior</h1>
      </div>
      <OAuthButtons
        next={next}
        github={github}
        onError={(text) => {
          setMessage(text);
          setPhase("error");
        }}
      />

      {phase === "sent" ? (
        <div className="au-notice" role="status">
          <p className="au-notice__title">Check your inbox</p>
          <p className="au-hint">
            We sent a sign-in link to {email}. It works once and expires in 10 minutes.
          </p>
          <button className="au-link au-hint" type="button" onClick={() => setPhase("idle")}>
            Use a different email
          </button>
        </div>
      ) : (
        <>
          {phase === "error" ? (
            <div className="au-notice au-notice--error" role="alert">
              <p className="au-notice__title">{message}</p>
            </div>
          ) : null}
          <div className="au-field">
            <label className="au-label" htmlFor="si-email">
              Email
            </label>
            <input
              className="au-input"
              id="si-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="tobi@northline.xyz"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <button
            className="au-btn au-btn--primary au-block"
            type="submit"
            disabled={phase === "sending"}
            style={{ marginTop: 4 }}
          >
            {phase === "sending" ? "Sending…" : "Email me a link"}
          </button>
        </>
      )}

      <p className="au-foot">
        New to Prior?{" "}
        <Link className="au-link" href="/sign-up">
          Create an account
        </Link>
      </p>
      </form>
      {guest ? <GuestButton /> : null}
    </>
  );
}
