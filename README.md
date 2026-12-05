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

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `PRIOR_API_URL` | empty | Base URL of the Prior API. Server-only; `NEXT_PUBLIC_PRIOR_API_URL` is read when this is unset. |
| `PRIOR_API_KEY` | empty | Key the console server sends upstream. Server-only: never in the bundle, HTML or any response. |
| `NEXT_PUBLIC_PRIOR_DATA` | `live` when either host URL is set, else `sample` | Data mode, fixed at build time. |
| `PRIOR_API_TIMEOUT_MS` | `30000` | Upstream read timeout. Timeouts are not retried; refused connections and 502/503/504 retry twice. |
| `PRIOR_API_POST_TIMEOUT_MS` | `15000` | Upstream write timeout (recall, replay, approve, revoke). |

In sample mode screens show a dashed **Sample data** chip. In live mode there is no fallback to sample data: no answer means a loading, empty or error state. Screens the API does not serve yet (Adapters, Ask Prior, the Evals model runner, Setup, Settings, auth) carry a **Preview** chip.

## How live data flows

- The browser only calls `/api/prior/...` (`app/api/prior/[...path]/route.ts`). The proxy forwards an allowlist of paths (`lib/api/proxy/policy.ts`) with the server key and answers 404 for anything else, such as `/v1/mcp` or `POST /v1/cases`.
- Reads go through a shared stale-while-revalidate cache on the server (`lib/api/server/cache.ts`): fresh answers are served as is, stale ones at once while one background call refreshes them, and concurrent misses share one upstream call. A successful write clears it. `/v1/keys` is never cached.
- Each screen prefetches its data on the server (`components/data/prefetch.tsx`) with a 1.2 s budget, then SWR takes over in the browser (`lib/hooks/live.ts`, `lib/hooks/data.ts`). The first request to a server instance warms the cache for Overview, Cases and rules (`lib/api/server/warm.ts`); there is no boot hook, so this works the same on Node and on Workers.
- Responses are validated with zod (`lib/api/schemas`) and mapped to screen types in `lib/api/map/*`.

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

If the key or URL is missing at runtime, the console shows a "not connected to Prior yet" page naming the missing setting, and `/api/healthz` answers 503 `misconfigured`.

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

## Tests

`pnpm test` runs without a server. `pnpm test:e2e` needs a checkout of [tobi-techy/PRIOR](https://github.com/tobi-techy/PRIOR) and a Python with it installed:

```bash
git clone https://github.com/tobi-techy/PRIOR /tmp/PRIOR && python -m venv /tmp/pv && /tmp/pv/bin/pip install -e /tmp/PRIOR
pnpm exec playwright install chromium
PRIOR_REPO=/tmp/PRIOR PRIOR_PYTHON=/tmp/pv/bin/python pnpm test:e2e
```

Global setup seeds 238 settled replay cases with `e2e/prior/seed.py`, starts `prior serve` and `next start` on free ports, and prints a load-time table per route (budget 2 s). `E2E_SKIP_SEED=1` and `E2E_SKIP_BUILD=1` reuse a previous store or build.

## Structure

```
app/
  (marketing)/page.tsx          landing
  (auth)/sign-in, sign-up       auth split screens
  (auth)/onboarding             create agent, agent ready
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
