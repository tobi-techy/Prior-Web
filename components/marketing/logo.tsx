/** The prior wordmark: the o is half filled. The past is known, the future is open. */
export function Logo({ href, className = "" }: { href?: string; className?: string }) {
  const mark = (
    <>
      pri
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.6" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <path d="M10 2.4A7.6 7.6 0 0 0 10 17.6Z" fill="currentColor" />
      </svg>
      r
    </>
  );
  if (href)
    return (
      <a className={`mk-logo ${className}`} href={href} aria-label="prior">
        {mark}
      </a>
    );
  return (
    <div className={`mk-logo ${className}`} aria-label="prior">
      {mark}
    </div>
  );
}
