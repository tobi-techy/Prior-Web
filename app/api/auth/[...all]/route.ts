import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth/server";

/** Better Auth's own endpoints: /api/auth/sign-in/social, /sign-in/magic-link, /magic-link/verify, /get-session, /sign-out. */
export const dynamic = "force-dynamic";

let handlers: ReturnType<typeof toNextJsHandler> | undefined;

const forRequest = () => (handlers ??= toNextJsHandler(getAuth()));

export const GET = (req: Request) => forRequest().GET(req);
export const POST = (req: Request) => forRequest().POST(req);
