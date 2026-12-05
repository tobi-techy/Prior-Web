import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { schema } from "./schema";

export type ConsoleDatabase = ReturnType<typeof connect>;

/** One pooled client per server process. Neon's pooled endpoint needs `prepare: false`. */
function connect(url: string) {
  const client = postgres(url, { max: 5, idle_timeout: 20, prepare: false });
  return drizzle(client, { schema });
}

let instance: ConsoleDatabase | undefined;

/** The console database from DATABASE_URL. Throws when auth runs without it, never at import. */
export function database(): ConsoleDatabase {
  if (instance) return instance;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set; the console needs Postgres when AUTH_MODE=multi");
  instance = connect(url);
  return instance;
}
