/* eslint-disable @next/next/no-img-element -- provider marks */
import Link from "next/link";

export function OAuthButtons({ next }: { next: string }) {
  return (
    <>
      <Link className="au-btn au-block" href={next}>
        <img src="/logos/github.svg" alt="" width={16} height={16} />
        Continue with GitHub
      </Link>
      <Link className="au-btn au-block" href={next}>
        <img src="/logos/google-color.svg" alt="" width={16} height={16} />
        Continue with Google
      </Link>
      <p className="au-or au-label">or</p>
    </>
  );
}
