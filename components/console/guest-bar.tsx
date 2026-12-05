"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** How often a guest waiting on their sandbox asks whether it is ready, and for how long. */
const POLL_MS = 2_000;
const MAX_POLLS = 30;

/**
 * The one thing a guest sees on every console screen: what this is, what their actions touch, and
 * the way out to their own agent. Nothing else nudges them.
 *
 * A guest whose sandbox is still being cloned reads the shared demo agent. The banner polls until the
 * sandbox answers ready and then refreshes, which re-renders every screen against the guest's own agent.
 */
export function GuestBar({ warming = false }: { warming?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(warming);

  useEffect(() => {
    if (!warming) return;
    let live = true;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      polls += 1;
      try {
        const res = await fetch("/api/guest/status", { cache: "no-store" });
        const body = res.ok ? ((await res.json()) as { state?: string }) : null;
        if (!live) return;
        if (body?.state === "ready") {
          setPending(false);
          router.refresh();
          return;
        }
      } catch {
        // The next poll asks again.
      }
      if (live && polls < MAX_POLLS) timer = setTimeout(poll, POLL_MS);
    };
    timer = setTimeout(poll, POLL_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [warming, router]);

  return (
    <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1 border-b border-ln bg-hover px-5 py-1.5 text-xs text-sub max-[640px]:px-3">
      <span className="chip font-mono">demo</span>
      <p className="min-w-0">
        <span className="text-ink">You&apos;re exploring a demo agent. Sign in to connect your own.</span>{" "}
        <span>Actions here are yours alone and reset in an hour.</span>
        {pending ? (
          <>
            {" "}
            <span className="text-ink">Your own copy is starting</span>
            <span> — changes unlock on their own in a moment.</span>
          </>
        ) : null}
      </p>
      <Link className="btn ml-auto" href="/sign-in">
        Sign in
      </Link>
    </div>
  );
}
