import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth/server";
import { isMultiAuth } from "@/lib/auth/mode";

/** Better Auth's own endpoints: /api/auth/sign-in/social, /sign-in/magic-link, /magic-link/verify, /get-session, /sign-out. */
export const dynamic = "force-dynamic";

let handlers: ReturnType<typeof toNextJsHandler> | undefined;

const forRequest = () => (handlers ??= toNextJsHandler(getAuth()));

/**
 * Single mode has no session, no database and no mail transport, so an auth call could only reach
 * Better Auth to fail there: answer it here, where the reason is one a client can read.
 */
const noAccounts = () =>
  Response.json(
    { error: { type: "not_configured", message: "Accounts are not enabled on this console" } },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );

export const GET = (req: Request) => (isMultiAuth() ? forRequest().GET(req) : noAccounts());
export const POST = (req: Request) => (isMultiAuth() ? forRequest().POST(req) : noAccounts());
