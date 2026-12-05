"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { GuestButton } from "./guest-button";
import { OAuthButtons } from "./oauth-buttons";

type Phase = "idle" | "sending" | "sent" | "error";

export function SignUpForm({ next, github, guest }: { next: string; github: boolean; guest: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");

  async function sendLink(event: React.FormEvent) {
    event.preventDefault();
    setPhase("sending");
    const { error } = await authClient.signIn.magicLink({
      email: email.trim(),
      name: name.trim() || undefined,
      callbackURL: next,
      newUserCallbackURL: "/onboarding",
      errorCallbackURL: "/sign-up",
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
        <h1 className="au-title">Create your account</h1>
        <p className="au-form__sub">Free for one agent and 10,000 Cases a month.</p>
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
          <p className="au-hint">We sent a link to {email}. Opening it finishes setting up your account.</p>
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
            <label className="au-label" htmlFor="su-name">
              Name
            </label>
            <input
              className="au-input"
              id="su-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Tobi Adeyemi"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="au-field">
            <label className="au-label" htmlFor="su-email">
              Email
            </label>
            <input
              className="au-input"
              id="su-email"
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
            {phase === "sending" ? "Sending…" : "Create account"}
          </button>
        </>
      )}

      <p className="au-fine">
        By continuing you agree to the{" "}
        <a className="au-link" href="#terms">
          Terms
        </a>{" "}
        and{" "}
        <a className="au-link" href="#privacy">
          Privacy Policy
        </a>
        .
      </p>
      <p className="au-foot">
        Already have an account?{" "}
        <Link className="au-link" href="/sign-in">
          Sign in
        </Link>
      </p>
      </form>
      {guest ? <GuestButton /> : null}
    </>
  );
}
