import { describe, expect, it } from "vitest";
import { sanitizeEvent } from "@/lib/events";

describe("sanitizeEvent", () => {
  it("accepts an allowlisted name with allowlisted properties", () => {
    expect(sanitizeEvent({ name: "ask_asked", props: { model: "gpt-4o", status: 200 } })).toEqual({
      name: "ask_asked",
      props: { model: "gpt-4o", status: 200 },
    });
  });

  it("rejects an unknown name or a missing one", () => {
    expect(sanitizeEvent({ name: "exfiltrate", props: {} })).toBeNull();
    expect(sanitizeEvent({ props: {} })).toBeNull();
    expect(sanitizeEvent("ask_asked")).toBeNull();
    expect(sanitizeEvent(null)).toBeNull();
  });

  it("drops properties that are not on the allowlist, including free text", () => {
    const out = sanitizeEvent({ name: "page_error", props: { path: "/console/cases", question: "why?", email: "a@b.co" } });
    expect(out).toEqual({ name: "page_error", props: { path: "/console/cases" } });
  });

  it("keeps booleans and finite numbers, drops the rest", () => {
    const out = sanitizeEvent({ name: "csv_exported", props: { rows: 12, mode: true, status: Number.NaN, path: { x: 1 } } });
    expect(out).toEqual({ name: "csv_exported", props: { rows: 12, mode: true } });
  });

  it("truncates long strings so a payload cannot smuggle content", () => {
    const out = sanitizeEvent({ name: "case_shared", props: { case_id: "x".repeat(500) } });
    expect(out?.props.case_id).toHaveLength(120);
  });
});
