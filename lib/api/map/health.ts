import { HealthSchema, type ApiHealth } from "../schemas";
import type { HealthStatus } from "@/lib/types";

export const parseHealth = (json: unknown) => HealthSchema.parse(json);

export const mapHealth = (h: ApiHealth): HealthStatus => ({
  ok: h.status === "ok",
  workerAlive: h.worker_alive,
  lastCycleAt: h.last_cycle_at,
  casesRecorded: h.cases_recorded,
  casesSettled: h.cases_settled,
  due: h.due,
  failed: h.failed,
  deferred: h.deferred,
});
