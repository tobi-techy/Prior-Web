# Prior Web

Landing page, auth and onboarding, and the Prior console, as one Next.js app.

## Run

```bash
pnpm install
cp .env.example .env.local   # optional: point at a live Prior API
pnpm dev                     # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Production build |
| `pnpm lint` | ESLint (next/core-web-vitals + TypeScript) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm format` | Prettier |

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `NEXT_PUBLIC_PRIOR_API_URL` | empty | Base URL of the Prior API. Empty means sample data. |
| `NEXT_PUBLIC_PRIOR_USE_SAMPLE` | `true` | Set to `false` to read the live API once the URL is set. |

While sample mode is on, screens show a small dashed **Sample data** chip so placeholder numbers are never mistaken for real ones.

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
  api/client.ts                 typed fetcher + endpoint map + useSample flag
  hooks/                        one data hook per screen (useCases, useRules, …)
  tokens.ts                     TS mirror of the design tokens
styles/
  globals.css                   Tailwind v4 + @theme mapping to tokens
  tokens.css                    light/dark CSS variables
  console.css, marketing.css, auth.css
```

Design rules live in [DESIGN.md](./DESIGN.md).

## Wiring the live API

Every screen reads through a hook in `lib/hooks/data.ts`, which calls `useResource(path, sample)`. Set `NEXT_PUBLIC_PRIOR_API_URL` and `NEXT_PUBLIC_PRIOR_USE_SAMPLE=false` and the hooks fetch `endpoints.*` from `lib/api/client.ts` instead; on a failed request they fall back to the sample and keep the chip on. The response shapes are the types in `lib/types.ts`.
