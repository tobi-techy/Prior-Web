import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { GUEST_COOKIE, guestEnabled } from "./guest-cookie";

/**
 * The guest session: a random id in an httpOnly cookie, HMAC-signed with the same secret as the
 * session cookie so a made-up value is refused. A guest has no account and no database row; the
 * console reads the demo agent through one shared guest key (lib/api/server/session-keys.ts).
 */
export interface Guest {
  id: string;
}

export { GUEST_COOKIE, GUEST_TTL_SECONDS, guestEnabled } from "./guest-cookie";

function secret(): string {
  return process.env.BETTER_AUTH_SECRET ?? "";
}

function sign(id: string, key: string): string {
  return createHmac("sha256", key).update(id).digest("base64url");
}

const same = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/** `id.signature` for a fresh random guest, or throws when the deployment has no secret to sign with. */
export function mintGuestCookieValue(): string {
  const key = secret();
  if (key.length < 16) throw new Error("BETTER_AUTH_SECRET is not set; guest sessions cannot be signed");
  const id = randomUUID();
  return `${id}.${sign(id, key)}`;
}

/** The guest id a cookie value proves, or null for anything unsigned, tampered with or from another secret. */
export function guestIdFrom(value: string | undefined, key = secret()): string | null {
  if (!value || key.length < 16) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0 || dot === value.length - 1) return null;
  const id = value.slice(0, dot);
  return same(sign(id, key), value.slice(dot + 1)) ? id : null;
}

/** The guest behind this request, or null when guest mode is off or the cookie does not verify. */
export async function readGuest(): Promise<Guest | null> {
  if (!guestEnabled()) return null;
  const store = await cookies();
  const id = guestIdFrom(store.get(GUEST_COOKIE)?.value);
  return id ? { id } : null;
}
