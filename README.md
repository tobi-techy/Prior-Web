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

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `PRIOR_API_URL` | empty | Base URL of the Prior API. Server-only. |
| `PRIOR_API_KEY` | empty | Key the console server sends upstream. Server-only: never in the bundle, HTML or any response. |
| `NEXT_PUBLIC_PRIOR_DATA` | `live` when `PRIOR_API_URL` is set, else `sample` | Data mode, fixed at build time. |
| `PRIOR_API_TIMEOUT_MS` | `30000` | Upstream read timeout. Timeouts are not retried; refused connections and 502/503/504 retry twice. |
| `PRIOR_API_POST_TIMEOUT_MS` | `15000` | Upstream write timeout (recall, replay, approve, revoke). |

In sample mode screens show a dashed **Sample data** chip. In live mode there is no fallback to sample data: no answer means a loading, empty or error state. Screens the API does not serve yet (Adapters, Ask Prior, the Evals model runner, Setup, Settings, auth) carry a **Preview** chip.

## How live data flows

- The browser only calls `/api/prior/...` (`app/api/prior/[...path]/route.ts`). The proxy forwards an allowlist of paths (`lib/api/proxy/policy.ts`) with the server key and answers 404 for anything else, such as `/v1/mcp` or `POST /v1/cases`.
- Reads go through a shared stale-while-revalidate cache on the server (`lib/api/server/cache.ts`): fresh answers are served as is, stale ones at once while one background call refreshes them, and concurrent misses share one upstream call. A successful write clears it. `/v1/keys` is never cached.
- Each screen prefetches its data on the server (`components/data/prefetch.tsx`) with a 1.2 s budget, then SWR takes over in the browser (`lib/hooks/live.ts`, `lib/hooks/data.ts`). The first request to a server instance warms the cache for Overview, Cases and rules (`lib/api/server/warm.ts`); there is no boot hook, so this works the same on Node and on Workers.
- Responses are validated with zod (`lib/api/schemas`) and mapped to screen types in `lib/api/map/*`.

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
