import type { Metadata } from "next";
import Link from "next/link";
import { StatusPage } from "@/components/status-page";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title="This page does not exist."
      actions={
        <>
          <Link href="/console/overview" className="btn btn-ink">
            Open the console
          </Link>
          <Link href="/" className="btn">
            Home
          </Link>
        </>
      }
    >
      <p>The link may be old or mistyped. Nothing was changed.</p>
    </StatusPage>
  );
}
