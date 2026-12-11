/**
 * Better Auth on the real schema: the generated migrations are applied to an in-process Postgres
 * (PGlite), then a magic link is requested, followed, and turned into a session cookie. This is
 * the piece a typecheck cannot prove: that the hand written Drizzle schema is the schema Better
 * Auth writes to, and that the cookie it issues is the one the middleware looks for.
 */
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";
import { getSessionCookie } from "better-auth/cookies";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { schema } from "@/db/schema";
import { COOKIE_PREFIX } from "@/lib/auth/constants";
import { MagicLinkQuota } from "@/lib/auth/limits";
import { continueLink, verifyHref } from "@/lib/auth/continue-link";
import { magicLinkEmail, type EmailMessage } from "@/lib/auth/email";
import { createAuth } from "@/lib/auth/server";

const BASE = "http://console.test";
const MIGRATIONS = fileURLToPath(new URL("../../db/migrations", import.meta.url));

type Db = ReturnType<typeof drizzle<typeof schema>>;

let db: Db;
let sent: EmailMessage[] = [];
const quota = new MagicLinkQuota();
let auth: ReturnType<typeof createAuth>;

function makeAuth(overrides: { env?: NodeJS.ProcessEnv } = {}) {
  return createAuth({
    database: db as never,
    sendEmail: {
      async send(message) {
        sent.push(message);
      },
    },
    quota,
    env: overrides.env ?? {
      NODE_ENV: "production",
      BETTER_AUTH_SECRET: "unit-test-secret-value-0123456789abcdef",
      BETTER_AUTH_URL: BASE,
      BETTER_AUTH_TRUSTED_ORIGINS: "https://prior.dev, https://www.prior.dev",
      GITHUB_CLIENT_ID: "gh-client",
      GITHUB_CLIENT_SECRET: "gh-secret",
    },
  });
}

const call = (path: string, init: RequestInit = {}) =>
  auth.handler(
    new Request(`${BASE}/api/auth${path}`, {
      ...init,
      headers: { origin: BASE, "content-type": "application/json", ...(init.headers ?? {}) },
    }),
  );

async function requestLink(
  email: string,
  headers: Record<string, string> = { "x-forwarded-for": "203.0.113.7" },
) {
  const response = await call("/sign-in/magic-link", {
    method: "POST",
    body: JSON.stringify({ email, callbackURL: "/console/overview" }),
    headers,
  });
  return response;
}

/** The link the sender was handed, minus the transport. */
function lastLink(): URL {
  const message = sent.at(-1);
  if (!message) throw new Error("no email was sent");
  const match = message.text.match(/https?:\/\/\S+/);
  if (!match) throw new Error("the email carried no link");
  return new URL(match[0]);
}

/** The verify GET a person's click reaches, rebuilt from the fragment the email carries. */
function lastVerifySearch(): string {
  const emailed = lastLink();
  const link = continueLink(emailed.hash);
  if (!link) throw new Error("the email carried no token");
  return new URL(verifyHref(link), BASE).search;
}

beforeAll(async () => {
  const client = new PGlite();
  db = drizzle(client, { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: MIGRATIONS });
  auth = makeAuth();
}, 60_000);

beforeEach(() => {
  sent = [];
});

describe("console auth on the generated schema", () => {
  it("applies the migrations the repository ships", async () => {
    const result = await (
      db as unknown as { execute: (query: unknown) => Promise<{ rows: Array<{ table_name: string }> }> }
    ).execute(
      sql`select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
    );
    expect(result.rows.map((row) => row.table_name)).toEqual([
      "account",
      "session",
      "user",
      "user_tenant",
      "verification",
    ]);
  });

  it("sends a single-use link and turns it into a session for a new user", async () => {
    const response = await requestLink("newcomer@northline.xyz");
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(1);
    const link = lastLink();
    expect(link.pathname).toBe("/sign-in/continue");
    expect(link.search).toBe("");
    expect(link.hash).toContain("token=");
    const search = lastVerifySearch();
    expect(new URLSearchParams(search).get("callbackURL")).toBe("/console/overview");

    const verified = await call(`/magic-link/verify${search}`, { method: "GET", headers: {} });
    expect(verified.status).toBe(302);
    expect(verified.headers.get("location")).toBe(`${BASE}/console/overview`);
    const setCookie = verified.headers.getSetCookie().join("; ");
    expect(setCookie).toContain(`${COOKIE_PREFIX}.session_token`);

    const cookie = verified.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const session = await auth.handler(new Request(`${BASE}/api/auth/get-session`, { headers: { cookie } }));
    const body = (await session.json()) as {
      user: { email: string; emailVerified: boolean };
      session: { expiresAt: string };
    };
    expect(body.user.email).toBe("newcomer@northline.xyz");
    expect(body.user.emailVerified).toBe(true);

    const replay = await call(`/magic-link/verify${search}`, { method: "GET", headers: {} });
    expect(replay.status).toBe(302);
    expect(replay.headers.get("location")).toContain("error=INVALID_TOKEN");
  });

  it("spends the token when a mail scanner's GET reaches the verify handler before the click", async () => {
    await requestLink("preview@northline.xyz");
    const search = lastVerifySearch();

    const preview = await call(`/magic-link/verify${search}`, {
      method: "GET",
      headers: { "sec-fetch-site": "none", "sec-fetch-mode": "no-cors", "sec-fetch-dest": "empty" },
    });
    expect(preview.status).toBe(302);

    const click = await call(`/magic-link/verify${search}`, { method: "GET", headers: {} });
    expect(click.status).toBe(302);
    expect(click.headers.get("location")).toContain("error=INVALID_TOKEN");
    expect(click.headers.getSetCookie().join("; ")).not.toContain(`${COOKIE_PREFIX}.session_token`);
  });



  it("hands the middleware the cookie it expects", async () => {
    await requestLink("cookie@northline.xyz");
    const verified = await call(`/magic-link/verify${lastVerifySearch()}`, { method: "GET", headers: {} });
    const cookie = verified.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const request = new Request(`${BASE}/console/overview`, { headers: { cookie } });
    expect(getSessionCookie(request, { cookiePrefix: COOKIE_PREFIX })).toBeTruthy();
    expect(
      getSessionCookie(new Request(`${BASE}/console/overview`), { cookiePrefix: COOKIE_PREFIX }),
    ).toBeNull();
  });

  it("refuses the sixth link for one address in an hour with 429", async () => {
    const address = "quota@northline.xyz";
    for (let i = 0; i < 5; i++) expect((await requestLink(address)).status).toBe(200);
    const refused = await requestLink(address);
    expect(refused.status).toBe(429);
    expect(refused.headers.get("x-retry-after")).toBe("3600");
    expect(sent).toHaveLength(5);
  });

  it("sends the magic link email through the configured mailbox", () => {
    const message = magicLinkEmail({
      to: "tobi@northline.xyz",
      url: "https://console.test/api/auth/magic-link/verify?token=abc",
    });
    expect(message.to).toBe("tobi@northline.xyz");
    expect(message.text).toContain("https://console.test/sign-in/continue#token=abc");
    expect(message.text).not.toContain("/api/auth/magic-link/verify");
    expect(message.html).toContain("Sign in to Prior");
  });

  it("keeps the session cookie httpOnly, lax and secure in production, under the prior prefix", () => {
    const options = auth.options as {
      session?: { expiresIn?: number; updateAge?: number; cookieCache?: { maxAge?: number } };
      advanced?: {
        cookiePrefix?: string;
        useSecureCookies?: boolean;
        defaultCookieAttributes?: Record<string, unknown>;
      };
      trustedOrigins?: string[];
    };
    expect(options.advanced?.cookiePrefix).toBe("prior");
    expect(options.advanced?.useSecureCookies).toBe(true);
    expect(options.advanced?.defaultCookieAttributes).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
    expect(options.session?.expiresIn).toBe(60 * 60 * 24 * 30);
    expect(options.session?.updateAge).toBe(60 * 60 * 24);
    expect(options.trustedOrigins).toEqual([BASE, "https://prior.dev", "https://www.prior.dev"]);
  });

  it("drops the GitHub provider when the credentials are absent and refuses to boot without a secret", () => {
    const bare = makeAuth({
      env: {
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "unit-test-secret-value-0123456789abcdef",
        BETTER_AUTH_URL: BASE,
      },
    });
    expect(Object.keys((bare.options.socialProviders ?? {}) as object)).toEqual([]);

    expect(() => makeAuth({ env: { NODE_ENV: "production", BETTER_AUTH_URL: BASE } })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
    expect(() =>
      makeAuth({
        env: { NODE_ENV: "production", BETTER_AUTH_SECRET: "unit-test-secret-value-0123456789abcdef" },
      }),
    ).toThrow(/BETTER_AUTH_URL/);
  });
});
