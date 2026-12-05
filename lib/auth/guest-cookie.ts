/**
 * The guest cookie's name and switch, kept free of Node APIs so the middleware (edge runtime) can
 * read both without pulling in the signing code.
 */

export const GUEST_COOKIE = "prior_guest";

export const GUEST_TTL_SECONDS = 24 * 60 * 60;

/** Guest mode is opt-in: a deployment turns it on with GUEST_MODE=on. */
export function guestEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.GUEST_MODE === "on";
}
