import Link from "next/link";

/** Onboarding wordmark: a half-filled o, drawn in CSS. */
export function Mark({ small }: { small?: boolean }) {
  return (
    <Link className={`au-mark ${small ? "au-mark--sm" : ""}`} href="/" aria-label="prior">
      pri<i />r
    </Link>
  );
}
