import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// A leaked CoinGecko key disqualifies the hackathon submission, and a NEXT_PUBLIC_ value is
// baked into the browser bundle, so both have to be caught before a push rather than after.

const repo = fileURLToPath(new URL("../..", import.meta.url));

const SKIP_DIRS = new Set([
  ".git",
  ".next",
  ".open-next",
  ".wrangler",
  "node_modules",
  "test-results",
  "playwright-report",
]);

const TEXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|mdx|yml|yaml|toml|sh|example)$/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (TEXT.test(name) || name.startsWith(".env")) out.push(path);
  }
  return out;
}

const files = walk(repo).map((path) => ({ path: relative(repo, path), body: readFileSync(path, "utf8") }));

// A real key is `CG-` plus a long token; docs and tests use short stand-ins like `cg-key`.
const KEY = /\bCG-[A-Za-z0-9_-]{20,}\b/g;
// Any NEXT_PUBLIC_ value that is long and unstructured is a secret, not a URL or a mode.
const PUBLIC_SECRET = /NEXT_PUBLIC_[A-Z0-9_]+\s*[:=]\s*["']?((?!https?:|\/|live|replay|guest)[A-Za-z0-9_-]{24,})/g;

describe("secret hygiene", () => {
  it("scans the repository it lives in", () => {
    expect(files.some((file) => file.path === "package.json")).toBe(true);
  });

  it("has no CoinGecko key committed outside env files", () => {
    const hits = files
      .filter((file) => !file.path.endsWith(".env.example"))
      .flatMap((file) => [...file.body.matchAll(KEY)].map((match) => `${file.path}: ${match[0].slice(0, 6)}…`));
    expect(hits).toEqual([]);
  });

  it("never puts a secret in a NEXT_PUBLIC_ variable", () => {
    const hits = files.flatMap((file) =>
      [...file.body.matchAll(PUBLIC_SECRET)].map((match) => `${file.path}: ${match[1]!.slice(0, 6)}…`),
    );
    expect(hits).toEqual([]);
  });
});
