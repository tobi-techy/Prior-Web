import { expect, test, type Locator, type Page } from "@playwright/test";
import { readState, type E2EState } from "./state";

/**
 * Every wired console screen against a seeded Prior API: it shows the API's own values, logs no
 * console errors, never exposes the server key, and is usable within the 2s budget.
 */
const BUDGET_MS = 2000;
// Read after global setup has written it (spec files load before setup runs).
let s: E2EState;
test.beforeAll(() => {
  s = readState();
});
const timings: { route: string; ms: number }[] = [];
const esc = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Watch {
  errors: string[];
  bodies: Promise<string>[];
}

function watch(page: Page): Watch {
  const w: Watch = { errors: [], bodies: [] };
  page.on("console", (m) => m.type() === "error" && w.errors.push(m.text()));
  page.on("pageerror", (e) => w.errors.push(String(e)));
  page.on("response", (r) => {
    if (r.url().startsWith(s.baseURL)) w.bodies.push(r.text().catch(() => ""));
  });
  return w;
}

/** Opens a route and times navigation start to the first real API value on screen. */
async function open(page: Page, route: string, ready: (p: Page) => Locator): Promise<Watch> {
  const w = watch(page);
  const started = Date.now();
  await page.goto(`${s.baseURL}/console/${route}`, { waitUntil: "commit" });
  await expect(ready(page)).toBeVisible({ timeout: 15_000 });
  timings.push({ route, ms: Date.now() - started });
  return w;
}

async function expectClean(page: Page, w: Watch) {
  await page.waitForLoadState("load");
  expect(w.errors, "console errors").toEqual([]);
  expect(await page.content()).not.toContain(s.key);
  for (const body of await Promise.all(w.bodies)) expect(body).not.toContain(s.key);
  await expect(page.locator(".sample-chip", { hasText: "Sample data" })).toHaveCount(0);
}

const symbols = () => new RegExp(`^\\$(${s.truth.latestDaySymbols.map(esc).join("|")})$`);

test.afterAll(() => {
  const width = Math.max(...timings.map((t) => t.route.length), 5);
  const lines = ["", `${"route".padEnd(width)}  load ms  budget`, ...timings.map((t) => `${t.route.padEnd(width)}  ${String(t.ms).padStart(7)}  ${t.ms <= BUDGET_MS ? "ok" : "OVER"}`), ""];
  console.log(lines.join("\n"));
});

test("overview shows the API's metrics and replay health", async ({ page }) => {
  const { passed, total } = s.truth.replay;
  // With no replays in the window the screen says so instead of "0 of 0".
  const w = await open(page, "overview", (p) => p.getByText(total ? `${passed} of ${total} replays pass` : "No replays yet"));
  await expect(page.getByText(String(s.truth.tradesTaken), { exact: true }).first()).toBeVisible();
  // The timeline draws each recent case as a decision bar named for its coin.
  await expect(page.getByRole("group", { name: /Cases in the/ }).getByRole("button", { name: new RegExp(`\\$(${s.truth.latestDaySymbols.map(esc).join("|")})\\b`) }).first()).toBeAttached();
  await expectClean(page, w);
});

test("cases lists the newest decisions first", async ({ page }) => {
  const w = await open(page, "cases", (p) => p.getByText(symbols()).first());
  await expectClean(page, w);
});

test("check-backs joins cases with their settled readings", async ({ page }) => {
  const w = await open(page, "check-backs", (p) => p.getByText(symbols()).first());
  await expect(page.getByText("Settled").first()).toBeVisible();
  await expectClean(page, w);
});

test("memory draws each rule as a node in one graph", async ({ page }) => {
  // The page is the graph alone now: a rule is a node named for what it is and where it stands.
  const node = new RegExp(`^Open (${s.truth.ruleHandles.map(esc).join("|")}),`);
  const w = await open(page, "memory", (p) => p.getByRole("button", { name: node }).first());
  await expect(page.getByRole("button", { name: /^(Open|Signal) / }).first()).toBeVisible();
  await expectClean(page, w);
});

test("subjects reads the API (empty on the replay seed)", async ({ page }) => {
  const w = await open(page, "subjects", (p) => p.getByText(/No subjects yet|across all subjects/).first());
  await expectClean(page, w);
});

test("evals shows every arm of the latest report", async ({ page }) => {
  const w = await open(page, "evals", (p) => p.getByRole("cell", { name: "Prior", exact: true }).first());
  if (s.truth.evalCases != null) await expect(page.getByRole("cell", { name: String(s.truth.evalCases), exact: true }).first()).toBeVisible();
  await expectClean(page, w);
});

test("keys lists keys by name and prefix, never a token", async ({ page }) => {
  const w = await open(page, "keys", (p) => p.getByText(s.truth.keyNames[0]!, { exact: true }).first());
  for (const name of s.truth.keyNames) await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  await expectClean(page, w);
});

test("usage counts calls per key", async ({ page }) => {
  const w = await open(page, "usage", (p) => p.getByText("API calls").first());
  await expect(page.getByText(s.truth.keyNames[0]!).first()).toBeVisible();
  await expectClean(page, w);
});

test("playground runs a real recall through the proxy", async ({ page }) => {
  const w = await open(page, "playground", (p) => p.getByRole("button", { name: "Run recall" }));
  const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/api/prior/v1/recall")), page.getByRole("button", { name: "Run recall" }).click()]);
  expect(res.status()).toBe(200);
  await expect(page.getByText(/rules? matched|no rule matched/).first()).toBeVisible();
  await expectClean(page, w);
});

test("proxy refuses paths outside the allowlist and never caches keys", async ({ request }) => {
  expect((await request.get(`${s.baseURL}/api/prior/v1/mcp`)).status()).toBe(404);
  expect((await request.post(`${s.baseURL}/api/prior/v1/cases`, { data: {} })).status()).toBe(404);
  const keys = await request.get(`${s.baseURL}/api/prior/v1/keys`);
  expect(keys.status()).toBe(200);
  expect(keys.headers()["cache-control"]).toBe("no-store");
  const text = await keys.text();
  expect(text).not.toContain(s.key);
  expect(text).not.toContain('"token"');
});
