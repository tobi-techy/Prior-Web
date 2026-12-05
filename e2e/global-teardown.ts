import { existsSync, rmSync } from "node:fs";
import { readState, STATE_FILE } from "./state";

/** Stops the servers global setup started (each is its own process group). */
export default async function globalTeardown() {
  if (!existsSync(STATE_FILE)) return;
  for (const pid of readState().pids) {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {}
  }
  rmSync(STATE_FILE);
}
