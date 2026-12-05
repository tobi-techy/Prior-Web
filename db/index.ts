import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "./schema";

export type ConsoleDatabase = ReturnType<typeof connect>;
export type DatabaseUrlSource = () => string | undefined;

/**
 * One pooled client per connection string, built on first use so a single-mode build needs no
 * database. `prepare: false` keeps it working behind a transaction pooler (Neon, PgBouncer) and
 * `fetch_types: false` skips a startup round trip; both are what Hyperdrive asks for on Workers,
 * where this map lives for the life of the isolate.
 */
function connect(url: string) {
  const client = postgres(url, { max: 5, idle_timeout: 20, prepare: false, fetch_types: false });
  return drizzle(client, { schema });
}

const connections = new Map<string, ConsoleDatabase>();
let source: DatabaseUrlSource | undefined;

/** Where the connection string comes from when it is not in DATABASE_URL, such as a binding. */
export function setDatabaseUrl(next: DatabaseUrlSource | undefined) {
  source = next;
}

export function databaseUrl(): string | undefined {
  return source?.() ?? process.env.DATABASE_URL;
}

export function database(): ConsoleDatabase {
  const url = databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set; the console needs Postgres when AUTH_MODE=multi");
  const existing = connections.get(url);
  if (existing) return existing;
  const created = connect(url);
  connections.set(url, created);
  return created;
}
