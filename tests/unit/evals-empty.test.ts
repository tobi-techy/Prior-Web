/**
 * The evals screen asks for /v1/evals/latest, which an agent with no replay answers 404 for. That 404
 * has to read as "no eval yet" (null report, empty state), never as a failed screen; every other
 * failure still surfaces as an error.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { errorText, fetcher } from "@/lib/hooks/live";
import { key } from "@/lib/api/resources";
import { Gate } from "@/components/data/screen-state";

function stub(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the latest eval", () => {
  it("reads as null data when the agent has no replay yet", async () => {
    stub(404, { error: { type: "not_found", message: "no eval is visible at as_of" } });
    const body = await fetcher(key.evalLatest(""));
    expect(body.data).toBeNull();
  });

  it("still fails loudly on a server error", async () => {
    stub(500, { error: { type: "internal", message: "boom" } });
    const err = await fetcher(key.evalLatest("")).catch((e: unknown) => e);
    expect(errorText(err)).toBe("boom");
  });
});

describe("Gate with a null report", () => {
  it("renders the screen's own empty state instead of an error", () => {
    const props = {
      r: { data: null, isSample: false, loading: false, error: null, retry: () => {} },
      title: "Evals",
      children: (report: null) => createElement("p", null, report === null ? "No eval has run yet" : "report"),
    };
    const html = renderToString(createElement(Gate<null>, props));
    expect(html).toContain("No eval has run yet");
  });
});
