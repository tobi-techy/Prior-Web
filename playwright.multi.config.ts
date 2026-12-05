import { defineConfig, devices } from "@playwright/test";

/**
 * The multi-tenant suite alone, against a console this config does not start: point
 * E2E_MULTI_BASE_URL at an AUTH_MODE=multi console and E2E_MAILBOX at its mail file.
 * `pnpm test:e2e` runs the single-mode suite with its own seeded API and build.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /tenancy\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, colorScheme: "dark", trace: "retain-on-failure" },
});
