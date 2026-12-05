import { defineConfig, devices } from "@playwright/test";

/**
 * The guest-mode suite alone: starts a stand-in Prior API (e2e/guest/stub-prior.mjs) and a console in
 * front of it, then runs e2e/guest.spec.ts.
 *
 * What the console needs, all overridable from the shell:
 *   E2E_GUEST_PORT      console port (default 3101)
 *   E2E_GUEST_API_PORT  stub API port (default 3111)
 *   DATABASE_URL        Postgres the console's auth tables live in
 *   NEXT_PUBLIC_PRIOR_DATA=live at `pnpm run build` time
 *
 * `pnpm test:e2e:guest` runs it. A console already running guest mode can be used instead with
 * E2E_GUEST_BASE_URL, which is what the handoff notes' manual run does.
 */
const PORT = Number(process.env.E2E_GUEST_PORT ?? 3101);
const API_PORT = Number(process.env.E2E_GUEST_API_PORT ?? 3111);
const USE_RUNNING = Boolean(process.env.E2E_GUEST_BASE_URL);

export default defineConfig({
  testDir: "./e2e",
  testMatch: /guest\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, colorScheme: "dark", trace: "retain-on-failure" },
  webServer: USE_RUNNING
    ? undefined
    : [
        {
          command: `node e2e/guest/stub-prior.mjs ${API_PORT}`,
          url: `http://127.0.0.1:${API_PORT}/__health`,
          reuseExistingServer: true,
          timeout: 30_000,
        },
        {
          command: `pnpm exec next start -p ${PORT}`,
          url: `http://127.0.0.1:${PORT}/sign-in`,
          reuseExistingServer: true,
          timeout: 120_000,
          env: {
            AUTH_MODE: "multi",
            GUEST_MODE: "on",
            BETTER_AUTH_URL: `http://127.0.0.1:${PORT}`,
            BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "local-dev-secret-change-me-0123456789abcdef",
            DATABASE_URL: process.env.DATABASE_URL ?? "postgres://prior:prior@127.0.0.1:54322/prior",
            EMAIL_TRANSPORT: "file",
            EMAIL_FILE: process.env.E2E_GUEST_MAILBOX ?? "/tmp/prior-web-guest/.emails.jsonl",
            EMAIL_FROM: "Prior <sign-in@prior.dev>",
            PRIOR_API_URL: `http://127.0.0.1:${API_PORT}`,
            PRIOR_SERVICE_KEY: "pr_svc_console_local",
            PRIOR_API_KEY: "pr_test_console_admin",
            NEXT_PUBLIC_PRIOR_DATA: "live",
          },
        },
      ],
});
