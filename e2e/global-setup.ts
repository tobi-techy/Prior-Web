import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, openSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { STATE_FILE, type E2EState } from "./state";

/**
 * Environment:
 *   PRIOR_REPO     checkout of tobi-techy/PRIOR (default /tmp/PRIOR)
 *   PRIOR_PYTHON   python with PRIOR installed (default python3)
 *   E2E_WORKDIR    where the seeded store and logs go (default /tmp/prior-web-e2e)
 *   E2E_SKIP_SEED  1 to reuse E2E_WORKDIR/prior.db (then PRIOR_SEED_KEY must be its key)
 *   E2E_SKIP_BUILD 1 to reuse an existing .next build (it must have been built with NEXT_PUBLIC_PRIOR_DATA=live)
 *
 * Against servers you started yourself (e.g. `opennextjs-cloudflare preview` on the Workers runtime):
 *   BASE_URL       console under test, e.g. http://127.0.0.1:8787; nothing is seeded, built or started
 *   E2E_API_URL    the Prior API that console reads (for the expected values)
 *   PRIOR_SEED_KEY its key
 */
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const REPO = process.env.PRIOR_REPO ?? "/tmp/PRIOR";
const PY = process.env.PRIOR_PYTHON ?? "python3";
const WORK = process.env.E2E_WORKDIR ?? "/tmp/prior-web-e2e";

const freePort = () =>
  new Promise<number>((ok, fail) => {
    const s = createServer();
    s.once("error", fail);
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => ok(port));
    });
  });

function run(cmd: string, args: string[], env: Record<string, string>, cwd = ROOT) {
  const r = spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: "inherit" });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} exited ${r.status}`);
}

function start(name: string, cmd: string, args: string[], env: Record<string, string>): ChildProcess {
  const log = openSync(join(WORK, `${name}.log`), "w");
  const child = spawn(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: ["ignore", log, log],
    detached: true,
  });
  child.unref();
  return child;
}

async function waitFor(url: string, timeoutMs: number, headers: Record<string, string> = {}) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return res;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`timed out waiting for ${url}`);
}

async function allPages(api: string, path: string, key: string) {
  const items: Record<string, unknown>[] = [];
  let cursor: string | null = null;
  do {
    const res = await fetch(
      `${api}${path}?limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      { headers: { Authorization: `Bearer ${key}` } },
    );
    const page = (await res.json()) as { items: Record<string, unknown>[]; next_cursor: string | null };
    items.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  return items;
}

export default async function globalSetup() {
  process.env.no_proxy = process.env.NO_PROXY = "localhost,127.0.0.1";
  if (process.env.BASE_URL) return external(process.env.BASE_URL.replace(/\/$/, ""));
  mkdirSync(WORK, { recursive: true });
  const db = join(WORK, "prior.db");
  const key = process.env.PRIOR_SEED_KEY ?? `pr_test_${randomBytes(16).toString("hex")}`;
  const [apiPort, webPort] = [await freePort(), await freePort()];
  const apiURL = `http://127.0.0.1:${apiPort}`;
  const baseURL = `http://127.0.0.1:${webPort}`;

  if (process.env.E2E_SKIP_SEED !== "1" || !existsSync(db)) {
    console.log(`[e2e] seeding ${db}`);
    run(PY, [join(ROOT, "e2e/prior/seed.py"), "--repo", REPO, "--db", db], { PRIOR_SEED_KEY: key });
    spawnSync(PY, ["-m", "prior", "worker", "--once", "--db", db], { cwd: REPO, stdio: "inherit" }); // heartbeat only; failure is fine
  }

  const pids: number[] = [];
  const api = start(
    "prior-serve",
    PY,
    ["-m", "prior", "serve", "--db", db, "--host", "127.0.0.1", "--port", String(apiPort)],
    { PYTHONPATH: REPO },
  );
  pids.push(api.pid!);
  await waitFor(`${apiURL}/health`, 60_000);

  const webEnv = {
    PRIOR_API_URL: apiURL,
    PRIOR_API_KEY: key,
    NEXT_PUBLIC_PRIOR_DATA: "live",
    NEXT_TELEMETRY_DISABLED: "1",
    // Single mode is read-only by default; the e2e console drives the write buttons (keys, replay, gate).
    CONSOLE_ALLOW_WRITES: "1",
  };
  if (process.env.E2E_SKIP_BUILD !== "1") {
    console.log("[e2e] next build");
    run("pnpm", ["exec", "next", "build"], webEnv);
  }
  const web = start(
    "next-start",
    "pnpm",
    ["exec", "next", "start", "-p", String(webPort), "-H", "127.0.0.1"],
    webEnv,
  );
  pids.push(web.pid!);
  writeFileSync(STATE_FILE, JSON.stringify({ baseURL, apiURL, key, pids, truth: null })); // so teardown can stop the servers if setup fails below
  await waitFor(`${baseURL}/api/prior/health`, 60_000);

  // The server warms its read cache at boot; wait for the slowest read (overview replays every case) to land.
  console.log("[e2e] warming the console read cache");
  for (const path of ["/v1/cases?limit=200", "/v1/rules?limit=200", "/v1/overview?window=7d"])
    await waitFor(`${baseURL}/api/prior${path}`, 180_000);

  writeFileSync(
    STATE_FILE,
    JSON.stringify(
      { baseURL, apiURL, key, pids, truth: await truthFrom(apiURL, key) } satisfies E2EState,
      null,
      2,
    ),
  );
}

/** What the API says, read directly with the key, so each spec checks the screen shows the API's values. */
async function truthFrom(apiURL: string, key: string): Promise<E2EState["truth"]> {
  const auth = { Authorization: `Bearer ${key}` };
  const overview = (await (await fetch(`${apiURL}/v1/overview?window=7d`, { headers: auth })).json()) as {
    metrics: { trades_taken: { value: number } };
    memory_health: { replay: { passed: number; total: number } };
  };
  const cases = await allPages(apiURL, "/v1/cases", key);
  const latest = cases.reduce((m, c) => Math.max(m, Date.parse(String(c.decided_at))), 0);
  const rules = await allPages(apiURL, "/v1/rules", key);
  const keys = await allPages(apiURL, "/v1/keys", key);
  const usage = await allPages(apiURL, "/v1/usage", key);
  const evalRes = await fetch(`${apiURL}/v1/evals/latest`, { headers: auth });
  const evalJson = evalRes.ok
    ? ((await evalRes.json()) as { arms: { name: string; metrics: Record<string, number | null> }[] })
    : null;

  return {
    tradesTaken: overview.metrics.trades_taken.value,
    replay: overview.memory_health.replay,
    latestDaySymbols: [
      ...new Set(
        cases
          .filter((c) => Date.parse(String(c.decided_at)) === latest)
          .map((c) => String((c.instrument as { symbol: string }).symbol).replace(/^\$/, "")),
      ),
    ],
    ruleHandles: rules.map((r) => String(r.handle)),
    keyNames: keys.map((k) => String(k.name)),
    usageCalls: usage.reduce((a, u) => a + Number(u.calls), 0),
    evalCases: evalJson?.arms.find((a) => a.name === "prior")?.metrics.cases ?? null,
  };
}

/** BASE_URL mode: the console and API are already running; only warm the console and read the expected values. */
async function external(baseURL: string) {
  const apiURL = process.env.E2E_API_URL;
  const key = process.env.PRIOR_SEED_KEY;
  if (!apiURL || !key) throw new Error("BASE_URL needs E2E_API_URL and PRIOR_SEED_KEY");
  await waitFor(`${baseURL}/api/prior/health`, 60_000);
  for (const path of ["/v1/cases?limit=200", "/v1/rules?limit=200", "/v1/overview?window=7d"])
    await waitFor(`${baseURL}/api/prior${path}`, 180_000);
  writeFileSync(
    STATE_FILE,
    JSON.stringify(
      { baseURL, apiURL, key, pids: [], truth: await truthFrom(apiURL, key) } satisfies E2EState,
      null,
      2,
    ),
  );
}
