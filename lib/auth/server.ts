import "server-only";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { schema } from "@/db/schema";
import { database, databaseUrl } from "@/db";
import { authKv, requestScope } from "@/lib/api/server/runtime";
import {
  COOKIE_PREFIX,
  MAGIC_LINKS_PER_IP_PER_HOUR,
  MAGIC_LINK_TTL_SECONDS,
  MAGIC_LINK_WINDOW_SECONDS,
  SESSION_REFRESH_SECONDS,
  SESSION_TTL_SECONDS,
} from "./constants";
import { senderFromEnv, magicLinkEmail, type EmailSender } from "./email";
import { clientIp, magicLinkQuota, type MagicLinkQuota } from "./limits";

export type AuthDatabase = Parameters<typeof drizzleAdapter>[0];
export type Auth = ReturnType<typeof createAuth>;

export interface AuthDeps {
  database: AuthDatabase;
  /** Defaults to Resend or the file transport from the environment. */
  sendEmail?: EmailSender;
  /** Defaults to the process-wide quota. */
  quota?: MagicLinkQuota;
  env?: NodeJS.ProcessEnv;
}

function resolveEmail(deps: AuthDeps, env: NodeJS.ProcessEnv): EmailSender {
  if (deps.sendEmail) return deps.sendEmail;
  try {
    return senderFromEnv(env);
  } catch {
    return {
      async send() {
        throw new APIError("SERVICE_UNAVAILABLE", {
          message: "Email sign-in is not configured on this console",
        });
      },
    };
  }
}

function trustedOrigins(env: NodeJS.ProcessEnv): string[] {
  const extra = (env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const base = env.BETTER_AUTH_URL?.replace(/\/$/, "");
  return [...new Set([...(base ? [base] : []), ...extra])];
}

export function createAuth(deps: AuthDeps) {
  const env = deps.env ?? process.env;
  const secret = env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  const baseURL = env.BETTER_AUTH_URL;
  if (!baseURL) throw new Error("BETTER_AUTH_URL is not set");

  const email = resolveEmail(deps, env);
  const quota = deps.quota ?? magicLinkQuota;
  const secureCookies = env.NODE_ENV === "production";
  const github =
    env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? {
          github: {
            clientId: env.GITHUB_CLIENT_ID,
            clientSecret: env.GITHUB_CLIENT_SECRET,
            scope: ["read:user", "user:email"],
          },
        }
      : {};

  return betterAuth({
    appName: "Prior console",
    secret,
    baseURL,
    trustedOrigins: trustedOrigins(env),
    database: drizzleAdapter(deps.database, { provider: "pg", schema, usePlural: false }),
    emailAndPassword: { enabled: false },
    socialProviders: github,
    session: {
      expiresIn: SESSION_TTL_SECONDS,
      updateAge: SESSION_REFRESH_SECONDS,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      cookiePrefix: COOKIE_PREFIX,
      useSecureCookies: secureCookies,
      defaultCookieAttributes: { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/" },
      ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
    },
    rateLimit: { enabled: true, window: 60, max: 100 },
    plugins: [
      magicLink({
        expiresIn: MAGIC_LINK_TTL_SECONDS,
        // The plugin's own per-IP rule wins over rateLimit.customRules, so the spec's 20 an hour
        // for send and verify is set here.
        rateLimit: { window: MAGIC_LINK_WINDOW_SECONDS, max: MAGIC_LINKS_PER_IP_PER_HOUR },
        sendMagicLink: async ({ email: address, url }, ctx) => {
          const request = ctx?.request;
          const verdict = await quota.consumeShared(address, request ? clientIp(request) : null, authKv());
          if (!verdict.allowed) {
            const perHour = verdict.scope === "email" ? 5 : MAGIC_LINKS_PER_IP_PER_HOUR;
            throw new APIError(
              "TOO_MANY_REQUESTS",
              {
                message: `Too many sign-in links. ${verdict.scope === "email" ? "This address" : "This network"} may ask for ${perHour} an hour. Try again later.`,
              },
              { "X-Retry-After": String(verdict.retryAfterSeconds) },
            );
          }
          await email.send(magicLinkEmail({ to: address, url }));
        },
      }),
      nextCookies(),
    ],
  });
}

let instance: { key: string; scope: object | undefined; auth: Auth } | undefined;

/**
 * The console's Better Auth instance, built on first use so a single-mode build needs no database.
 * The key is the configuration it was built from: on Workers each isolate meets the environment per
 * request, and a cached instance must not outlive a change to it. The instance holds the database
 * client it was built with, so on Workers it is also scoped to the request that created it.
 */
export function getAuth(): Auth {
  const scope = requestScope();
  const key = [process.env.BETTER_AUTH_SECRET, process.env.BETTER_AUTH_URL, databaseUrl()].join("|");
  if (instance?.key !== key || instance.scope !== scope)
    instance = { key, scope, auth: createAuth({ database: database() }) };
  return instance.auth;
}
