import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Real Prior API answers captured from a seeded `prior serve` (see e2e/prior/seed.py). */
export const fixture = (name: string): unknown => JSON.parse(readFileSync(join(__dirname, "..", "fixtures", `${name}.json`), "utf8"));
