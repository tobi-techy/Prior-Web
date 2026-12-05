import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** What global setup started and what the API itself says, for the specs to assert against. */
export interface E2EState {
  baseURL: string;
  apiURL: string;
  key: string;
  pids: number[];
  truth: {
    tradesTaken: number;
    replay: { passed: number; total: number };
    latestDaySymbols: string[];
    ruleHandles: string[];
    keyNames: string[];
    usageCalls: number;
    evalCases: number | null;
  };
}

export const STATE_FILE = fileURLToPath(new URL(".state.json", import.meta.url));
export const readState = (): E2EState => JSON.parse(readFileSync(STATE_FILE, "utf8"));
