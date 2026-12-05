/** Shared by the auth server and the middleware, so neither has to import the other. */

/** Console cookie namespace. The session cookie is `prior.session_token`, `__Secure-prior...` over https. */
export const COOKIE_PREFIX = "prior";

/** 30 days, extended by another 30 every time a session older than a day is used. */
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
export const SESSION_REFRESH_SECONDS = 60 * 60 * 24;

/** A magic link is single use and short lived. */
export const MAGIC_LINK_TTL_SECONDS = 10 * 60;

export const MAGIC_LINK_WINDOW_SECONDS = 60 * 60;
export const MAGIC_LINKS_PER_IP_PER_HOUR = 20;
