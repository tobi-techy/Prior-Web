"use server";

/**
 * Mints a read-only case link. Server-only because the signature needs a secret and the public page
 * needs a long-lived read credential afterwards.
 *
 * Available in single mode, where the console already reads every case with one server key: the
 * operator is choosing to publish one case, and the link proves it for seven days. In multi mode the
 * console only ever holds short-lived per-agent session keys, so there is no credential a public
 * visitor could be served with; the action says so instead of producing a link that cannot open.
 */
import { headers } from "next/headers";
import { isLive } from "@/lib/api/config";
import { isMultiAuth } from "@/lib/auth/mode";
import { mintShareToken, sharePath, shareSecret } from "@/lib/share/link";

export type ShareResult = { ok: true; url: string; expiresAt: number } | { ok: false; error: string };

const CASE_ID = /^[A-Za-z0-9_.:-]{1,120}$/;

export async function createCaseShareLink(caseId: string): Promise<ShareResult> {
  if (!isLive) return { ok: false, error: "Sample cases stay in this browser: there is no API case to share." };
  if (isMultiAuth()) {
    return { ok: false, error: "Read-only links need a single-agent server key. This console acts for per-user agents, so it cannot hand a visitor a credential to read one." };
  }
  if (!CASE_ID.test(caseId)) return { ok: false, error: "That case id cannot be shared." };

  const secret = shareSecret();
  if (!secret) return { ok: false, error: "Set SHARE_SECRET (or BETTER_AUTH_SECRET) to sign read-only links." };

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const { token, expiresAt } = mintShareToken(caseId, secret);
  return { ok: true, url: new URL(sharePath(caseId, token), `${proto}://${host}`).toString(), expiresAt };
}
