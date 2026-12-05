import { describe, expect, it } from "vitest";
import { mapCreatedKey, mapKey, parseKeyPage } from "@/lib/api/map/keys";
import type { ApiKeyRow } from "@/lib/api/schemas";

const TOKEN = "pr_test_2f9a8b7c6d5e4f3a2b1c0d9e";

const row: ApiKeyRow = {
  id: "key_1",
  name: "staging-agent",
  prefix: "pr_test_2f9a8b7c",
  env: "test",
  scopes: ["record", "recall"],
  agent_id: "ag_1",
  kind: "user",
  created_by: { key_id: "key_0", name: "console session" },
  created_at: "2026-12-05T09:00:00Z",
  known_at: "2026-12-05T09:00:00Z",
  revoked_at: null,
  synthetic: false,
};

describe("keys mapper", () => {
  it("keeps the token in the create response and nothing else", () => {
    const made = mapCreatedKey({ ...row, token: TOKEN });
    expect(made.token).toBe(TOKEN);
    expect(made.row.id).toBe("key_1");
    expect(JSON.stringify(made.row)).not.toContain(TOKEN);
    expect("token" in made.row).toBe(false);
  });

  it("treats a listed row as a key, never as a create response", () => {
    const page = parseKeyPage({ items: [row], next_cursor: null });
    const mapped = mapKey(page.items[0]!, "2026-12-04");
    expect(JSON.stringify(mapped)).not.toContain('"token"');
    expect(mapped.prefix).toBe("pr_test_2f9a8b7c");
    expect(mapped.lastUsedAt).toBe("2026-12-04");
    expect(() => mapCreatedKey(row)).toThrow();
  });

  it("reads kind, creator and expiry off the row", () => {
    expect(mapKey(row, null)).toMatchObject({ kind: "user", createdBy: "console session", expiresAt: null });
    expect(mapKey({ ...row, kind: "session", expires_at: "2026-12-05T09:15:00Z" }, null)).toMatchObject({ kind: "session", expiresAt: "2026-12-05T09:15:00Z" });
  });

  it("names the key that minted another, and the cli when the cli did", () => {
    expect(mapKey({ ...row, created_by: { key_id: "key_0" } }, null).createdBy).toBe("key_0");
    expect(mapKey({ ...row, created_by: { cli: true } }, null).createdBy).toBe("cli");
    expect(mapKey({ ...row, kind: null }, null).kind).toBe("user");
  });

  it("treats a key created before kind existed as a user key", () => {
    const legacy: Record<string, unknown> = { ...row };
    delete legacy.kind;
    delete legacy.created_by;
    expect(mapKey(legacy as unknown as ApiKeyRow, null)).toMatchObject({ kind: "user", createdBy: null });
  });
});
