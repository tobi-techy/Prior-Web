# Prior Web

Landing page, auth and onboarding, and the Prior console, as one Next.js app.

## Run

```bash
pnpm install
cp .env.example .env.local   # set PRIOR_API_URL and PRIOR_API_KEY for live data
pnpm dev                     # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Production build |
| `pnpm lint` | ESLint (next/core-web-vitals + TypeScript) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest: mappers on real API fixtures, proxy security and caching |
| `pnpm test:e2e` | Playwright against a seeded Prior API (see below) |
| `pnpm format` | Prettier |
| `pnpm cf:build` | Next build + OpenNext Worker bundle in `.open-next/` |
| `pnpm cf:preview` | Build and serve on the local Workers runtime (wrangler dev) |
| `pnpm cf:deploy` | Build and deploy to Cloudflare Workers |
| `pnpm db:generate` | New SQL in `db/migrations` from `db/schema.ts` after an auth schema change |
| `pnpm db:migrate` | Apply the migrations to `DATABASE_URL` |

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `PRIOR_API_URL` | empty | Base URL of the Prior API. Server-only; `NEXT_PUBLIC_PRIOR_API_URL` is read when this is unset. |
| `PRIOR_API_KEY` | empty | Key the console server sends upstream. Server-only: never in the bundle, HTML or any response. |
| `NEXT_PUBLIC_PRIOR_DATA` | `live` when either host URL is set, else `sample` | Data mode, fixed at build time. |
| `PRIOR_API_TIMEOUT_MS` | `30000` | Upstream read timeout. Timeouts are not retried; refused connections and 502/503/504 retry twice. |
| `PRIOR_API_POST_TIMEOUT_MS` | `15000` | Upstream write timeout (recall, replay, approve, revoke). |
| `AUTH_MODE` | `single` | `single` is the pre-auth console (one key, no database). `multi` turns on accounts. |
| `CONSOLE_ALLOW_WRITES` | empty | In `AUTH_MODE=single` the console is read-only: every GET and `POST /v1/recall` reach the API, everything else answers `403 writes_disabled` and write buttons stay hidden. `1` (also `true`, `yes`, `on`) allows keys, replay and the rule gate again. Has no effect in multi mode. |
| `PRIOR_SERVICE_KEY` | empty | Service key with scope `provision`, used in `AUTH_MODE=multi`. Creates accounts and agents and mints session keys; it cannot read trading data. Server-only. |
| `BETTER_AUTH_URL` | empty | Public origin of the console. Magic links and OAuth callbacks are built from it. Required when `AUTH_MODE=multi`. |
| `BETTER_AUTH_SECRET` | empty | Signs session cookies and magic-link tokens. 32+ random bytes. Required when `AUTH_MODE=multi`. |
| `BETTER_AUTH_TRUSTED_ORIGINS` | empty | Extra origins allowed to call `/api/auth`, comma separated. |
| `DATABASE_URL` | empty | Postgres for users, sessions and the user-to-Prior-account link. Required when `AUTH_MODE=multi`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | empty | GitHub OAuth app. Without both, the GitHub button is hidden and magic link is the only way in. |
| `RESEND_API_KEY` / `EMAIL_FROM` | empty / `Prior <sign-in@prior.dev>` | Magic-link mail through Resend. |
| `EMAIL_TRANSPORT` / `EMAIL_FILE` | empty / `.emails.jsonl` | `EMAIL_TRANSPORT=file` writes each message to `EMAIL_FILE` for local dev and e2e. Never logs a link. |
| `LLM_API_KEY` | empty | Server-only key for Ask Prior's OpenAI-compatible gateway. Without it, live Ask Prior reports itself unconfigured. |
| `LLM_API_URL` / `LLM_MODEL` | `https://api.llmapi.ai/v1` / `gpt-4o` | Gateway base URL (without a trailing slash) and the chat model to call. |
| `SHARE_SECRET` | empty | Signs expiring read-only case links. Falls back to `BETTER_AUTH_SECRET`. |
| `NEXT_PUBLIC_SITE_URL` | empty | Absolute origin for `robots.txt`, `sitemap.xml` and JSON-LD. Falls back to `BETTER_AUTH_URL`, then `https://prior.dev`. |

In sample mode screens show a dashed **Sample data** chip. In live mode there is no fallback to sample data: no answer means a loading, empty or error state. Screens the API does not serve yet (Adapters, Ask Prior, the Evals model runner, Setup, Settings, auth) carry a **Preview** chip.

## Accounts and sign-in

`AUTH_MODE=single` is the console this repository shipped with: no accounts, every route reads the Prior API with `PRIOR_API_KEY`. `AUTH_MODE=multi` adds accounts with [Better Auth](https://better-auth.com) on Postgres:

- `/sign-in` and `/sign-up` send a magic link (10 minutes, single use) through Resend, or through `EMAIL_TRANSPORT=file` locally, and offer GitHub when an OAuth app is configured. There are no passwords.
- `middleware.ts` gates `/console`, `/onboarding` and `/api/prior`: without a session cookie console pages redirect to `/sign-in?next=...` and the proxy answers `401`. The cookie is only checked there; `requireConsoleAccess()` in the console layout validates it against the database.
- The schema is `db/schema.ts`, migrated by `pnpm exec drizzle-kit generate` into `db/migrations`. `pnpm test` applies those migrations to an in-process Postgres (PGlite) and runs a full magic-link sign-in, so a schema change that Better Auth cannot write to fails in CI without a database service.
- Limits are 5 links per address per hour and 20 per client IP per hour. Both counters are in memory, so a second instance keeps its own.
- Nothing in the auth stack assumes a long-lived Node process: `db/index.ts` connects on first use, reads `DATABASE_URL` then, and takes `prepare: false` / `fetch_types: false` / `max: 5` so the same code runs against a transaction pooler or a Workers deploy behind Hyperdrive. There the connection string arrives as a binding rather than an environment variable, so hand it over once per request with `setDatabaseUrl(() => env.HYPERDRIVE.connectionString)`. `EMAIL_TRANSPORT=file` is the one filesystem path, and it loads `node:fs` only when it actually sends.

## How live data flows

- The browser only calls `/api/prior/...` (`app/api/prior/[...path]/route.ts`). The proxy forwards an allowlist of paths (`lib/api/proxy/policy.ts`) with the server key and answers 404 for anything else, such as `/v1/mcp` or `POST /v1/cases`.
- Reads go through a shared stale-while-revalidate cache on the server (`lib/api/server/cache.ts`): fresh answers are served as is, stale ones at once while one background call refreshes them, and concurrent misses share one upstream call. A successful write clears it. `/v1/keys` is never cached.
- Each screen prefetches its data on the server (`components/data/prefetch.tsx`) with a 1.2 s budget, then SWR takes over in the browser (`lib/hooks/live.ts`, `lib/hooks/data.ts`). The first request to a server instance warms the cache for Overview, Cases and rules (`lib/api/server/warm.ts`); there is no boot hook, so this works the same on Node and on Workers.
- Responses are validated with zod (`lib/api/schemas`) and mapped to screen types in `lib/api/map/*`.

## Memory graph

`/console/memory` is one graph and nothing else: filled dots are rules, squares are playbooks, rings are the signals they read, small dots are the evidence cases, and a ring inside a case is its settled outcome (green won, red lost). Size is evidence, colour is state, and the scrubber redraws the picture at an earlier as-of.

- The picture comes from `GET /v1/memory/graph?as_of=&agent_id=&limit=` (`prior/api/routes/memory.py`), which draws only what existed at `as_of`: a rule before its `valid_from`, or a case and its outcome before their `known_at`, is not in the answer at all.
- It keeps the newest `limit` cases (default 90) plus the older cases a rule still cites, and sets `truncated` when it had to leave something out; the screen prints that under the scrubber.
- An empty graph means the agent has recorded nothing the rules can point at yet. Record a few cases (`POST /v1/cases`) or use the sample agent, let their check-backs settle, and approve a proposed rule: each recorded case adds a dot, and a settled case adds its outcome ring.

## Sign-in and tenancy

With `AUTH_MODE=multi`, the console owns identity and the Prior API owns tenancy:

- Sign in with GitHub or an email magic link (Better Auth, Postgres). Middleware sends a request without a session to `/sign-in`, and `/api/prior/*` answers 401 JSON.
- First sign-in runs `/onboarding`: a server action calls `POST /v1/provision/accounts` and `POST /v1/provision/accounts/{id}/agents`, stores both ids in `user_tenant`, then the wizard makes the first key (shown once) and shows the MCP / SDK snippet with that key filled in.
- The sidebar lists the account's agents and switches `active_agent_id`; "New agent" creates one, up to five per account. The account menu signs out.
- Every proxied call resolves session -> `user_tenant` -> a session key for the active agent (`lib/api/server/session-keys.ts`): 15-minute TTL, minted in single flight, refreshed below 20 % of its life, and re-minted once after an upstream 401. The read cache is namespaced per agent, so no body crosses agents. No token ever reaches the browser.

Point `PRIOR_API_URL` at the API and give the console a `PRIOR_SERVICE_KEY` minted by the API's bootstrap (`PRIOR_BOOTSTRAP_SERVICE_KEY`). `AUTH_MODE=single` keeps the old behaviour for local dev and e2e and needs neither auth nor a database.

A single-mode deployment that is meant to be a public read-only window needs nothing else: leave `CONSOLE_ALLOW_WRITES` unset and the proxy refuses every write path (`/v1/keys`, `/v1/keys/:id/revoke`, `/v1/cases/:id/replay`, `/v1/rules/:id/{approve,pause,reject}`) with `403 writes_disabled` before it reaches the API, while the console hides the buttons that would trigger them. The key it holds needs only read scope and `recall`. Local dev and e2e set `CONSOLE_ALLOW_WRITES=1` because they drive those buttons.

## Deploy to Cloudflare

The console runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare). `wrangler.jsonc` names the Worker `prior-console`; `open-next.config.ts` holds the adapter config.

### First deploy (from your Mac)

```bash
pnpm install
pnpm dlx wrangler login                     # opens the browser, pick your Cloudflare account
pnpm wrangler secret put PRIOR_API_KEY      # paste the production key when asked; never goes in git
pnpm cf:deploy                              # next build + OpenNext bundle + wrangler deploy
```

`PRIOR_API_URL` is a plain var in `wrangler.jsonc` (`"vars": { "PRIOR_API_URL": "https://prior-api.fly.dev" }`); change it there and deploy again to point at another API. The deploy prints the URL, `https://prior-console.<your-subdomain>.workers.dev`. Check it with:

```bash
curl https://prior-console.<your-subdomain>.workers.dev/api/healthz   # {"status":"ok","mode":"live","api":{"reachable":true,...}}
```

Before deploying from your Mac, make sure `.env`, `.env.local` and `.env.production` hold no `PRIOR_API_KEY`: OpenNext copies Next.js `.env` files into the Worker bundle. Keep the key only in `wrangler secret`.

If the key or URL is missing at runtime, the console shows a "not connected to Prior yet" page naming the missing setting, and `/api/healthz` answers 503 `misconfigured` with the same list: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, a Postgres binding and `RESEND_API_KEY` join that list in multi mode. The first such request also logs one line naming them.

### Accounts on Workers (`AUTH_MODE=multi`)

Single mode needs nothing more. To turn on accounts, set `AUTH_MODE=multi` and `BETTER_AUTH_URL` (the Worker's public origin) as vars in `wrangler.jsonc`, and the rest as secrets (`PRIOR_API_KEY` is still needed: guest mode reads the demo agent with it):

```bash
pnpm wrangler secret put PRIOR_SERVICE_KEY      # provision-scope key from the API's bootstrap
pnpm wrangler secret put BETTER_AUTH_SECRET     # openssl rand -base64 32
pnpm wrangler secret put RESEND_API_KEY         # plus EMAIL_FROM as a var
pnpm wrangler secret put GITHUB_CLIENT_ID       # optional, with GITHUB_CLIENT_SECRET; callback $BETTER_AUTH_URL/api/auth/callback/github
pnpm wrangler secret put GITHUB_CLIENT_SECRET
```

#### Postgres through Hyperdrive

Hyperdrive keeps the origin database's pool at the edge and hands the Worker a connection string per request, which is the only kind of connection a Worker may have:

```bash
pnpm wrangler hyperdrive create prior-console --connection-string="postgres://user:pass@host/db"
```

Put the id it prints in `wrangler.jsonc` (the commented block there) and deploy:

```jsonc
"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<id>" }]
```

`db/index.ts` reads `env.HYPERDRIVE.connectionString` per request and builds one client for that request, keyed by the request's Cloudflare context, so no socket outlives it; the Better Auth instance is scoped the same way. On Node (`next start`, `next dev`) nothing changes: one pooled client per `DATABASE_URL` for the life of the process. A `DATABASE_URL` Worker secret still works if you have not created the Hyperdrive config yet, and is what `pnpm db:migrate` uses from your Mac:

```bash
DATABASE_URL=... pnpm db:migrate                # once, before the first sign-in
```

`postgres` resolves to its Workers build (`cloudflare:sockets`) under `nodejs_compat`; Better Auth, drizzle and Resend use only fetch and Web Crypto. The one filesystem path in the code, `EMAIL_TRANSPORT=file`, cannot run on Workers and says so if reached: use Resend in a deployment.

### Custom domain (later)

Cloudflare dashboard → Workers & Pages → `prior-console` → Settings → Domains & Routes → Add → Custom domain (e.g. `console.prior.dev`, the zone must be on Cloudflare). Or add to `wrangler.jsonc` and deploy:

```jsonc
"routes": [{ "pattern": "console.prior.dev", "custom_domain": true }]
```

HSTS (2 years, includeSubDomains, preload) is sent on HTTPS, so only add a domain whose subdomains all serve HTTPS.

### Auto-deploy from GitHub

`.github/workflows/deploy-cloudflare.yml` runs on every push to `main` (and by hand from the Actions tab, main only): typecheck, lint, unit tests, `pnpm cf:build`, bundle size, `wrangler deploy`. Add two repo secrets under Settings → Secrets and variables → Actions:

| Secret | Where to get it |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com → My Profile → API Tokens → Create Token → template **Edit Cloudflare Workers** |
| `CLOUDFLARE_ACCOUNT_ID` | dash.cloudflare.com → Workers & Pages → Account ID in the right sidebar |

`PRIOR_API_KEY` stays a Worker secret (set once above); deploys keep it.

### Run it locally on the Workers runtime

```bash
cat > .dev.vars <<'VARS'                      # gitignored; overrides wrangler.jsonc vars locally
PRIOR_API_URL=http://127.0.0.1:8765
PRIOR_API_KEY=pr_test_...
VARS
pnpm cf:preview                               # http://localhost:8787
BASE_URL=http://127.0.0.1:8787 E2E_API_URL=http://127.0.0.1:8765 PRIOR_SEED_KEY=pr_test_... pnpm test:e2e
```

### Logs and production behaviour

- `pnpm wrangler tail prior-console` streams logs; Workers Logs (observability) is on in `wrangler.jsonc`. Each proxy request writes one JSON line: `{"ts","msg":"proxy","method","path","status","ms","cache"}`, where `cache` is `hit`, `stale`, `join`, `miss` or `bypass`. Paths only, never the query or the key.
- Security headers come from `middleware.ts` (nonce CSP with `strict-dynamic`, `connect-src 'self'`, `frame-ancestors 'none'`, HSTS on HTTPS, nosniff, `strict-origin-when-cross-origin`, Permissions-Policy). Build assets get `immutable` caching from `public/_headers`; proxy reads keep their own short `Cache-Control`.
- The server read cache lives per Worker isolate (bounded to 500 entries / ~24 MB) and the first request to an isolate warms Overview, Cases and rules.

## Ask Prior, public links and telemetry

- **Ask Prior (⌘J)** answers from the caller's own memory: `POST /api/ask` resolves the session, guest sandbox or single-mode key, reads that agent's cases and rules through the usual upstream path, and only then calls an OpenAI-compatible model. The browser never sends a prompt and the model never sees another agent's data. Configure `LLM_API_KEY` plus, optionally, `LLM_API_URL` (default `https://api.llmapi.ai/v1`) and `LLM_MODEL` (default `gpt-4o`). Without a key the panel says it is not configured. Questions are capped at 12 per caller per minute and the answers are never cached.
- **Read-only case links** are signed and expire after 7 days (`lib/share/link.ts`, `SHARE_SECRET` or `BETTER_AUTH_SECRET`). `Share read-only` in a case copies a `/share/case/<id>?t=…` URL; the page renders that one case for a visitor with no session. This is available in `AUTH_MODE=single`, where the console already holds one long-lived read key: multi mode only has short-lived per-agent keys, so the action explains that instead of minting a link that cannot open.
- **Review marks** in the case panel are kept in this browser (`localStorage`): the API has no review route yet, so the button says where the mark lives instead of implying a server write.
- **Telemetry** is same-origin and allowlisted (`lib/events.ts`, `POST /api/events`): the CSP keeps `connect-src` to 'self', so there is no third-party pixel. Each accepted event is one JSON log line next to the proxy lines, which `wrangler tail` shows. The landing page, console and shared cases are covered by `app/robots.ts` and `app/sitemap.ts`; the console and shared cases stay `noindex`.
- **Magic-link quotas** are per process unless a Workers KV namespace is bound as `AUTH_KV` (`wrangler kv namespace create AUTH_KV`), in which case every isolate counts the same sends. KV is eventually consistent, so this raises the real ceiling rather than enforcing an exact number; a KV error fails open so sign-in is never blocked.

## Tests

`pnpm test` runs without a server. `pnpm test:e2e` needs a checkout of [tobi-techy/PRIOR](https://github.com/tobi-techy/PRIOR) and a Python with it installed:

```bash
git clone https://github.com/tobi-techy/PRIOR /tmp/PRIOR && python -m venv /tmp/pv && /tmp/pv/bin/pip install -e /tmp/PRIOR
pnpm exec playwright install chromium
PRIOR_REPO=/tmp/PRIOR PRIOR_PYTHON=/tmp/pv/bin/python pnpm test:e2e
```

`e2e/tenancy.spec.ts` covers the multi-tenant flow: two people sign up by magic link, each gets an agent of their own, the first key is shown once and never again, and no page or response carries a token. It skips unless `PRIOR_TEST_MULTI=1` and both of these are set:

| Variable | Meaning |
| --- | --- |
| `PRIOR_TEST_MULTI` | `1` opts the run into the multi-tenant suite; unset, it skips cleanly in single mode |
| `E2E_MULTI_BASE_URL` | A running `AUTH_MODE=multi` console, built with `PRIOR_SERVICE_KEY` against a prior serve bootstrapped with `PRIOR_BOOTSTRAP_SERVICE_KEY` |
| `E2E_MAILBOX` | Path to the file the magic-link transport appends one `{"to": "a@b.com", "url": "…"}` line to per mail |

Global setup seeds 238 settled replay cases with `e2e/prior/seed.py`, starts `prior serve` and `next start` on free ports, and prints a load-time table per route (budget 2 s). `E2E_SKIP_SEED=1` and `E2E_SKIP_BUILD=1` reuse a previous store or build.

## Structure

```
app/
  (marketing)/page.tsx          landing
  (auth)/sign-in, sign-up       auth split screens
  (auth)/onboarding             three-step setup: agent, first key, connect
  (console)/console/...         overview, cases, memory, subjects, check-backs,
                                playground, evals, keys, usage, adapters, settings, setup
components/
  ui/                           Button, Badge, Chip, Card, Table, Tabs, SlideOver, Tooltip,
                                CopyId, Kbd, Stat, EmptyState, CodeBlock, Icon, Coin
  charts/                       plain SVG charts (daily bars, health ring, sparkbars, edge track)
  marketing/                    landing sections
  auth/                         auth and onboarding pieces
  console/                      shell (sidebar, top bar, as-of bar, ⌘K, Ask Prior, API drawer)
                                and one file per screen component
lib/
  types.ts                      Case, Rule, Subject, CheckBack, EvalRun, ApiKey, Venue …
  data/*.ts                     typed sample data, separate from UI
  api/                          config, proxy (policy, handle), server upstream + cache, zod schemas,
                                mappers (map/*), resources (one cache key per resource), browser client
  hooks/                        live.ts (SWR) and data.ts (one hook per screen)
  tokens.ts                     TS mirror of the design tokens
styles/
  globals.css                   Tailwind v4 + @theme mapping to tokens
  tokens.css                    light/dark CSS variables
  console.css, marketing.css, auth.css
```

Design rules live in [DESIGN.md](./DESIGN.md).

## Recall in a trading loop

`POST /api/recall` is a deadline-guarded view of the Prior API's `POST /v1/recall`, for callers that
would rather hold memory to a wall-clock budget than write timeout handling around a client.

```bash
curl -s -X POST "$CONSOLE/api/recall" \
  -H "content-type: application/json" \
  -d '{"deadline_ms":150,"decision_hint":"buy","facts":{"top10_share":41}}'
```

`deadline_ms` defaults to 150 and is clamped to 25-1000. If memory does not answer in time the
response is still 200 with `degraded: true`, empty `rules` and `similar`, and a `reason` - proceed on
the agent's own reasoning instead of blocking. Nothing is cached; recall is only valid as of now.
A direct call to `POST /v1/recall` saves one network hop if the caller already holds a Prior key.

`GET /api/rules/net` aggregates settled cases per rule and subtracts the execution fees the API
reports, so a rule's net figure is money rather than a counterfactual. It is bounded (200 check-backs,
60 case reads) and cached for 90 seconds; rows without a fee record are counted separately.
