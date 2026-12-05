import "server-only";

import { errorFrom } from "../errors";
import type { Transport } from "../transport";
import { resolveAccess } from "./access";
import { call } from "./upstream";

/**
 * Server transport for React Server Components: same contract as the browser one, no proxy hop.
 * It reads with the caller's own authority, so a prefetched screen paints that viewer's agent and
 * never another tenant's or the demo agent's data.
 */
export const serverTransport: Transport = async (path, init) => {
  const access = await resolveAccess();
  const entry = await call(path, {
    method: init?.method,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: init?.signal,
    token: access.token,
    scope: access.scope,
  });
  let body: unknown = null;
  try {
    body = JSON.parse(entry.body);
  } catch {}
  if (entry.status >= 300) throw errorFrom(entry.status, body);
  return body;
};
