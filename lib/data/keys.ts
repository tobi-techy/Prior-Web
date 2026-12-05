import type { ApiKey } from "@/lib/types";

export const KEYS: ApiKey[] = [
  { id: "prod-agent", name: "prod-agent", kind: "user", env: "live", last4: "3f9a", scopes: ["record", "recall"], lastUsedMin: 4, lastUsedAt: "Thu 3 Dec 2026, 12:27 WAT (UTC+01:00)", createdBy: "tobi@", created: "28 Nov" },
  { id: "backtest-runner", name: "backtest-runner", kind: "user", env: "test", last4: "a71c", scopes: ["record", "recall", "read"], lastUsedMin: 120, lastUsedAt: "Thu 3 Dec 2026, 10:31 WAT (UTC+01:00)", createdBy: "tobi@", created: "25 Nov" },
  { id: "grafana-readonly", name: "grafana-readonly", kind: "user", env: "live", last4: "0d22", scopes: ["read"], lastUsedMin: 1440, lastUsedAt: "Wed 2 Dec 2026, 12:18 WAT (UTC+01:00)", createdBy: "tobi@", created: "20 Nov" },
  { id: "old-laptop", name: "old-laptop", kind: "user", env: "live", last4: "9be4", scopes: ["record", "recall"], lastUsedMin: 27360, lastUsedAt: "Sat 14 Nov 2026, 09:40 WAT (UTC+01:00)", createdBy: "tobi@", created: "12 Nov", revoked: "30 Nov" },
];

export const SCOPES: { id: ApiKey["scopes"][number]; help: string }[] = [
  { id: "record", help: "Write Cases." },
  { id: "recall", help: "Read memory before a trade." },
  { id: "read", help: "Dashboards and exports." },
  { id: "admin", help: "Create and revoke keys, approve and pause rules." },
];
