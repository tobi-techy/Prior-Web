/**
 * The console runs on Cloudflare Workers as well as on a long-lived Node server, and the two differ
 * exactly here: on Workers the environment arrives per request, behind a Hyperdrive binding, and no
 * socket may outlive the request that opened it. These pin that, and pin that a deployment which is
 * missing a setting says which one.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const CONTEXT = Symbol.for("__cloudflare-context__");
const HYPERDRIVE = "postgres://user:pass@hyperdrive.local:5432/prior";
const DIRECT = "postgres://prior:prior@db.test:5432/prior";

/** Stands in for OpenNext keeping the current request's context in AsyncLocalStorage. */
let request: { env: Record<string, unknown> } | undefined;

const enterRequest = (env: Record<string, unknown> = {}) => {
  request = { env };
  return request;
};

const original = { ...process.env };

beforeEach(() => {
  request = undefined;
  Object.defineProperty(globalThis, CONTEXT, { configurable: true, get: () => request });
});

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[CONTEXT];
  process.env = { ...original };
  request = undefined;
});

describe("database client on Workers", () => {
  it("takes the connection string from the Hyperdrive binding before DATABASE_URL", async () => {
    process.env.DATABASE_URL = DIRECT;
    enterRequest({ HYPERDRIVE: { connectionString: HYPERDRIVE } });
    const { databaseUrl } = await import("@/db");
    expect(databaseUrl()).toBe(HYPERDRIVE);

    request = { env: {} };
    expect(databaseUrl()).toBe(DIRECT);
  });

  it("gives each request its own client and reuses it within that request", async () => {
    process.env.DATABASE_URL = DIRECT;
    const { database } = await import("@/db");

    const firstRequest = enterRequest({ HYPERDRIVE: { connectionString: HYPERDRIVE } });
    const first = database();
    expect(database()).toBe(first);

    const secondRequest = enterRequest({ HYPERDRIVE: { connectionString: HYPERDRIVE } });
    expect(database()).not.toBe(first);

    request = firstRequest;
    expect(database()).toBe(first);
    expect(secondRequest).not.toBe(firstRequest);
  });

  it("keeps the process-wide pool outside a request", async () => {
    process.env.DATABASE_URL = DIRECT;
    const { database } = await import("@/db");
    const first = database();
    expect(database()).toBe(first);
  });
});

describe("missing settings are named", () => {
  it("lists what a multi-mode deployment lacks, without values", async () => {
    process.env.AUTH_MODE = "multi";
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.BETTER_AUTH_URL;
    delete process.env.RESEND_API_KEY;
    delete process.env.DATABASE_URL;
    const { authProblems } = await import("@/lib/api/server/env");
    expect(authProblems()).toEqual([
      "BETTER_AUTH_SECRET is not set",
      "BETTER_AUTH_URL is not set",
      "no Postgres: bind Hyperdrive or set DATABASE_URL",
      "RESEND_API_KEY is not set, so sign-in cannot send mail",
    ]);
  });

  it("is satisfied by a Hyperdrive binding plus the account settings", async () => {
    process.env.AUTH_MODE = "multi";
    process.env.BETTER_AUTH_SECRET = "workers-test-secret-0123456789abcdef";
    process.env.BETTER_AUTH_URL = "https://console.prior.dev";
    process.env.RESEND_API_KEY = "re_test_key";
    enterRequest({ HYPERDRIVE: { connectionString: HYPERDRIVE } });
    const { authProblems } = await import("@/lib/api/server/env");
    expect(authProblems()).toEqual([]);
  });

  it("asks a single-mode console for nothing but the Prior API", async () => {
    delete process.env.AUTH_MODE;
    const { authProblems } = await import("@/lib/api/server/env");
    expect(authProblems()).toEqual([]);
  });
});
