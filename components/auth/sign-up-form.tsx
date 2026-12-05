"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { OAuthButtons } from "./oauth-buttons";

export function SignUpForm() {
  const router = useRouter();
  return (
    <form
      className="au-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/onboarding");
      }}
    >
      <div className="au-form__head">
        <h1 className="au-title">Create your account</h1>
        <p className="au-form__sub">Free for one agent and 10,000 Cases a month.</p>
      </div>
      <OAuthButtons next="/onboarding" />
      <div className="au-field">
        <label className="au-label" htmlFor="su-name">
          Name
        </label>
        <input className="au-input" id="su-name" type="text" autoComplete="name" placeholder="Tobi Adeyemi" />
      </div>
      <div className="au-field">
        <label className="au-label" htmlFor="su-email">
          Email
        </label>
        <input className="au-input" id="su-email" type="email" autoComplete="email" placeholder="tobi@northline.xyz" />
      </div>
      <div className="au-field">
        <label className="au-label" htmlFor="su-pass">
          Password
        </label>
        <input className="au-input" id="su-pass" type="password" autoComplete="new-password" aria-describedby="su-pass-hint" />
        <p className="au-hint" id="su-pass-hint">
          At least 12 characters
        </p>
      </div>
      <button className="au-btn au-btn--primary au-block" type="submit" style={{ marginTop: 4 }}>
        Create account
      </button>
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
  );
}
