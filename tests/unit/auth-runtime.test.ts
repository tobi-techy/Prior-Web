/**
 * The console has to run where the environment arrives per request (Cloudflare Workers, Hyperdrive)
 * as well as on a long-lived Node server. These pin the two properties that makes it possible: the
 * database client is built on first use around whatever connection string is current, and the Better
 * Auth instance is rebuilt when that environment changes instead of pinning the first request's.
 */
import { afterEach, describe, expect, it } from "vitest";
import { database, databaseUrl, setDatabaseUrl } from "@/db";
import { getAuth } from "@/lib/auth/server";

const original = { ...process.env };

const env = (values: Record<string, string>) => {
  for (const [key, value] of Object.entries(values)) process.env[key] = value;
};

afterEach(() => {
  process.env = { ...original };
  setDatabaseUrl(undefined);
});

describe("console auth under a per-request environment", () => {
  it("takes the connection string from the environment, or from a binding", () => {
    env({ DATABASE_URL: "postgres://prior:prior@db.test:5432/prior" });
    expect(databaseUrl()).toBe("postgres://prior:prior@db.test:5432/prior");

    setDatabaseUrl(() => "postgres://user:pass@hyperdrive.test:5432/prior");
    expect(databaseUrl()).toBe("postgres://user:pass@hyperdrive.test:5432/prior");
  });

  it("fails when used without a connection string, never at import", () => {
    delete process.env.DATABASE_URL;
    expect(databaseUrl()).toBeUndefined();
    expect(() => database()).toThrow(/DATABASE_URL/);
  });

  it("keeps one client per connection string", () => {
    env({ DATABASE_URL: "postgres://prior:prior@db.test:5432/prior" });
    const first = database();
    expect(database()).toBe(first);

    setDatabaseUrl(() => "postgres://prior:prior@other.test:5432/prior");
    expect(database()).not.toBe(first);
  });

  it("rebuilds the auth instance when the environment changes", () => {
    env({
      DATABASE_URL: "postgres://prior:prior@db.test:5432/prior",
      BETTER_AUTH_SECRET: "runtime-test-secret-0123456789abcdef",
      BETTER_AUTH_URL: "http://console.test",
    });
    const first = getAuth();
    expect(getAuth()).toBe(first);

    env({ BETTER_AUTH_URL: "https://console.prior.dev" });
    expect(getAuth()).not.toBe(first);
  });
});
