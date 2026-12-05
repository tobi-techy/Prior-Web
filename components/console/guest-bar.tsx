"use client";

import Link from "next/link";

/**
 * The one thing a guest sees on every console screen: what this is, what their actions touch, and
 * the way out to their own agent. Nothing else nudges them.
 */
export function GuestBar() {
  return (
    <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1 border-b border-ln bg-hover px-5 py-1.5 text-xs text-sub max-[640px]:px-3">
      <span className="chip font-mono">demo</span>
      <p className="min-w-0">
        <span className="text-ink">You&apos;re exploring a demo agent. Sign in to connect your own.</span>{" "}
        <span>Actions here are yours alone and reset in an hour.</span>
      </p>
      <Link className="btn ml-auto" href="/sign-in">
        Sign in
      </Link>
    </div>
  );
}
