"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { OAuthButtons } from "./oauth-buttons";

export function SignInForm() {
  const router = useRouter();
  return (
    <form
      className="au-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        router.push("/onboarding/ready");
      }}
    >
      <div className="au-form__head">
        <h1 className="au-title">Sign in to Prior</h1>
      </div>
      <OAuthButtons next="/onboarding/ready" />
      <div className="au-field">
        <label className="au-label" htmlFor="si-email">
          Email
        </label>
        <input className="au-input" id="si-email" type="email" autoComplete="email" placeholder="tobi@northline.xyz" />
      </div>
      <div className="au-field">
        <div className="au-field__top">
          <label className="au-label" htmlFor="si-pass">
            Password
          </label>
          <Link className="au-link au-hint" href="/sign-in">
            Forgot?
          </Link>
        </div>
        <input className="au-input" id="si-pass" type="password" autoComplete="current-password" />
      </div>
      <button className="au-btn au-btn--primary au-block" type="submit" style={{ marginTop: 4 }}>
        Sign in
      </button>
      <p className="au-foot">
        New to Prior?{" "}
        <Link className="au-link" href="/sign-up">
          Create an account
        </Link>
      </p>
    </form>
  );
}
