import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end run against a real Prior API: global setup seeds a store with e2e/prior/seed.py,
 * starts `prior serve` and `next start` on free ports, and tears both down afterwards.
 * See e2e/README section in README.md for the environment it needs.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts$/,
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, colorScheme: "dark", trace: "retain-on-failure" },
});
