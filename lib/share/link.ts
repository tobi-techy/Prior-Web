import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Read-only case links. A link carries `caseId` and an expiry, signed with the console's own secret,
 * so the public page can prove the operator chose to share this case without storing anything.
 *
 * Why a signed link and not a public case route: the console's key must never be the thing that makes
 * a case public. A link is only minted by a signed-in (or single-mode) console action, expires, and
 * proves nothing beyond the one case it names.
 */

export const SHARE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** The secret used to sign links: SHARE_SECRET when set, else the auth secret. Empty disables sharing. */
export function shareSecret(env: NodeJS.ProcessEnv = process.env): string {
  return (env.SHARE_SECRET ?? env.BETTER_AUTH_SECRET ?? "").trim();
}

export interface ShareToken {
  /** `<expiryMs>.<signature>`: expiry is readable so the page can say when the link ends. */
  token: string;
  expiresAt: number;
}

const sign = (caseId: string, expiresAt: number, secret: string) =>
  createHmac("sha256", secret).update(`${caseId}.${expiresAt}`).digest("base64url");

export function mintShareToken(caseId: string, secret: string, now: number = Date.now(), ttlMs: number = SHARE_TTL_MS): ShareToken {
  if (!caseId) throw new Error("a share link needs a case id");
  if (!secret) throw new Error("SHARE_SECRET or BETTER_AUTH_SECRET is required to sign share links");
  const expiresAt = now + ttlMs;
  return { token: `${expiresAt}.${sign(caseId, expiresAt, secret)}`, expiresAt };
}

export type ShareVerdict = { ok: true; expiresAt: number } | { ok: false; reason: "malformed" | "expired" | "signature" };

/** Checks a token against the case it names. Constant-time signature compare, expiry last. */
export function verifyShareToken(caseId: string, token: string | undefined, secret: string, now: number = Date.now()): ShareVerdict {
  if (!token || !secret) return { ok: false, reason: "malformed" };
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1) return { ok: false, reason: "malformed" };
  const expiresAt = Number(token.slice(0, dot));
  if (!Number.isFinite(expiresAt) || expiresAt <= 0) return { ok: false, reason: "malformed" };
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(caseId, expiresAt, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "signature" };
  if (now >= expiresAt) return { ok: false, reason: "expired" };
  return { ok: true, expiresAt };
}

/** The path, with the token as a query value so it survives copy/paste and never lands in a referer path. */
export function sharePath(caseId: string, token: string): string {
  return `/share/case/${encodeURIComponent(caseId)}?t=${encodeURIComponent(token)}`;
}
