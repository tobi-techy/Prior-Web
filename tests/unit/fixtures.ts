import { readFileSync } from "node:fs";

/** Real Prior API answers captured from a seeded `prior serve` (see e2e/prior/seed.py). */
export const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8"));
