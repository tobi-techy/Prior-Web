"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusPage } from "@/components/status-page";
import { track } from "@/lib/telemetry";

/** Any page that throws while rendering. Shows the error reference, never the message or stack. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("page error", error.digest ?? "");
    track("page_error", { path: window.location.pathname, status: error.digest ?? "no_digest" });
  }, [error]);
  return (
    <StatusPage
      code={error.digest ? `Error · ${error.digest}` : "Error"}
      title="Something went wrong on this page."
      actions={
        <>
          <button type="button" className="btn btn-ink" onClick={reset}>
            Try again
          </button>
          <Link href="/console/overview" className="btn">
            Back to Overview
          </Link>
        </>
      }
    >
      <p>Your data is safe. Try again, and if it keeps happening, share the reference above.</p>
    </StatusPage>
  );
}
