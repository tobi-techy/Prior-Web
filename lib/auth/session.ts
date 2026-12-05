import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isMultiAuth, signInUrl } from "./mode";
import { getAuth, type Auth } from "./server";

export type Session = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;

/** The signed-in console user, or null. Always null in single mode, where there are no accounts. */
export async function getSession(): Promise<Session | null> {
  if (!isMultiAuth()) return null;
  return getAuth().api.getSession({ headers: await headers() });
}

/** The signed-in user, or a redirect to /sign-in that remembers where they were going. */
export async function requireSession(nextPath?: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(nextPath ? signInUrl(nextPath) : "/sign-in");
  return session;
}

/** Route guard for the console shell: a session in multi mode, nothing to check in single mode. */
export async function requireConsoleAccess(nextPath?: string): Promise<Session | null> {
  if (!isMultiAuth()) return null;
  return requireSession(nextPath);
}
