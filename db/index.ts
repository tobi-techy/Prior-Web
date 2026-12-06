import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { hyperdriveUrl, requestScope } from "@/lib/api/server/runtime";
import { schema } from "./schema";

export type ConsoleDatabase = ReturnType<typeof connect>;
export type DatabaseUrlSource = () => string | undefined;

/**
 * `prepare: false` keeps it working behind a transaction pooler (Hyperdrive, Neon, PgBouncer) and
 * `fetch_types: false` skips a startup round trip over the wire; both are what Hyperdrive asks for.
 */
function connect(url: string) {
  const client = postgres(url, { max: 5, idle_timeout: 20, prepare: false, fetch_types: false });
  return drizzle(client, { schema });
}

/** Node (`next start`) keeps one pooled client per connection string for the life of the process. */
const connections = new Map<string, ConsoleDatabase>();

/**
 * Workers cannot share a socket between requests, so the client is keyed by the request's own
 * Cloudflare context: one connection per request, released with the context.
 */
const requestConnections = new WeakMap<object, ConsoleDatabase>();

let source: DatabaseUrlSource | undefined;

/** Where the connection string comes from when it is not DATABASE_URL, such as a binding. */
export function setDatabaseUrl(next: DatabaseUrlSource | undefined) {
  source = next;
}

/** Hyperdrive first (Workers), then DATABASE_URL: local dev, or a Worker secret before Hyperdrive exists. */
export function databaseUrl(): string | undefined {
  return source?.() ?? hyperdriveUrl() ?? process.env.DATABASE_URL;
}

export function database(): ConsoleDatabase {
  const url = databaseUrl();
  if (!url) {
    throw new Error(
      "No Postgres connection string: bind Hyperdrive on Workers or set DATABASE_URL; AUTH_MODE=multi needs a database",
    );
  }

  const scope = requestScope();
  if (scope) {
    const existing = requestConnections.get(scope);
    if (existing) return existing;
    const created = connect(url);
    requestConnections.set(scope, created);
    return created;
  }

  const existing = connections.get(url);
  if (existing) return existing;
  const created = connect(url);
  connections.set(url, created);
  return created;
}
