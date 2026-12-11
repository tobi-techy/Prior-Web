import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  // tsconfig keeps JSX as-is for Next; component tests need it compiled.
  // tsconfig keeps jsx "preserve" for Next; the render tests need the automatic runtime here.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${root}` },
      // `server-only` throws outside React Server Components; the code under test is server code.
      { find: /^server-only$/, replacement: `${root}tests/stubs/server-only.ts` },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    env: { TZ: "UTC" },
    // Tests re-import the module graph (vi.resetModules); on a slow disk that alone can pass 5 s.
    testTimeout: 20_000,
  },
});
