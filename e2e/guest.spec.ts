import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * The guest path end to end: the landing CTA and the sign-in button both reach a console that needs no
 * account, the banner is there on every screen, the actions the spec allows work on the guest's own
 * sandbox, and the ones it forbids stay shut.
 *
 * Needs an AUTH_MODE=multi GUEST_MODE=on console (built with NEXT_PUBLIC_PRIOR_DATA=live) pointed at a
 * Prior API that serves POST /v1/provision/guest-sandbox; e2e/guest/stub-prior.mjs stands in for it
 * until PRIOR ships the route, and serves the payload shapes captured in tests/fixtures. That stub
 * also answers 202 on demand (`POST /__warm`), which is the only way the warming path is provable
 * before MIND-35's pool exists.
 * PRIOR_TEST_GUEST=1 is the switch, so the other suites never depend on any of this.
 */
const ENABLED = process.env.PRIOR_TEST_GUEST === "1";
const BASE = (process.env.E2E_GUEST_BASE_URL ?? "").replace(/\/$/, "");
const ready = ENABLED && BASE.length > 0;
test.skip(!ready, "needs PRIOR_TEST_GUEST=1 and E2E_GUEST_BASE_URL pointing at a guest-mode console");

const BUDGET_MS = 2000;
const PROPOSED = "R-volume_usd-ge-73.2985";
const TOKEN = /\bpr_(?:test|live|ses|svc|user|boot)_[A-Za-z0-9_-]{20,}/;

async function enterAsGuest(page: Page): Promise<number> {
  await page.goto(`${BASE}/sign-in`);
  const started = Date.now();
  await page.getByRole("button", { name: "Try it with a sample agent" }).click();
  await page.waitForURL("**/console/overview");
  return Date.now() - started;
}

/** The banner's two promises, on whichever screen we are looking at. */
async function expectBanner(page: Page) {
  await expect(page.getByText("You're exploring a demo agent. Sign in to connect your own.")).toBeVisible();
  await expect(page.getByText("Actions here are yours alone and reset in an hour.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
}

test("sign-in sends a guest to a live Overview inside the budget", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", (r) => {
    if (r.url().startsWith(BASE)) void r.text().then((b) => bodies.push(b)).catch(() => undefined);
  });

  const ms = await enterAsGuest(page);
  // Overview's own numbers, from the store the sandbox cloned: a demo agent, not an empty shell.
  const numbers = page.getByRole("region", { name: "Key numbers" });
  await expect(numbers).toContainText("Trades taken", { timeout: 15_000 });
  await expect(numbers).toContainText("159");
  await expect(page.getByRole("region", { name: "Memory health" })).toContainText("238 of 238 replays pass");
  expect(ms, "guest to Overview").toBeLessThan(BUDGET_MS);

  await expectBanner(page);
  expect(await page.content()).not.toMatch(TOKEN);
  for (const body of bodies) expect(body).not.toMatch(TOKEN);
});

test("a guest whose sandbox is still being built reads the demo and swaps it in on its own", async ({ page, request }) => {
  const api = Number(process.env.E2E_GUEST_API_PORT ?? 3111);
  // The click's claim is the one the pool makes it wait for: a 202, not a key.
  await request.post(`http://127.0.0.1:${api}/__build`, { data: { claims: 1 } });

  const ms = await enterAsGuest(page);
  expect(ms, "guest to Overview while warming").toBeLessThan(BUDGET_MS);
  await expect(page.getByText("Your own copy is starting")).toBeVisible();
  // Reads still work, off the demo agent the console shares.
  await expect(page.getByRole("region", { name: "Key numbers" })).toContainText("Trades taken");

  // No poll from the browser: the banner refreshes once the sandbox answers ready.
  await expect(page.getByText("Your own copy is starting")).toHaveCount(0, { timeout: 15_000 });

  // The actions the spec allows work on the sandbox that replaced the demo.
  await approve(page);
  await page.goto(`${BASE}/console/memory`);
  await expect(page.getByRole("button", { name: `Open ${PROPOSED}` })).toContainText("Active");
});

test("the landing hero's live-console button reaches the same console", async ({ page }) => {
  await page.goto(`${BASE}/`);
  await page.getByRole("button", { name: /Try the live console/i }).click();
  await page.waitForURL("**/console/overview");
  await expectBanner(page);
});

test("Keys shows a guest no keys at all, and no way to make one", async ({ page }) => {
  await enterAsGuest(page);
  await page.goto(`${BASE}/console/keys`);
  await expect(page.getByText("Your copy has no keys of its own")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create key" })).toHaveCount(0);
  // The API hides guest keys from the list, so the demo agent's own keys never appear here.
  await expect(page.getByText("console e2e admin")).toHaveCount(0);
  await expectBanner(page);
});

test("Playground recalls against the guest's own sandbox", async ({ page }) => {
  await enterAsGuest(page);
  await page.goto(`${BASE}/console/playground`);
  await page.getByRole("button", { name: "Run recall" }).click();
  const result = page.getByRole("region", { name: "Result" });
  await expect(result).toContainText("200 OK");
  await expect(result).toContainText("skip");
  await expect(result).toContainText("matched this snapshot");
});

test("a guest approves a rule on their sandbox and no other guest sees it", async ({ browser }) => {
  const guestA = { context: await browser.newContext(), page: undefined as unknown as Page };
  guestA.page = await guestA.context.newPage();
  await enterAsGuest(guestA.page);
  const guestB = { context: await browser.newContext(), page: undefined as unknown as Page };
  guestB.page = await guestB.context.newPage();
  await enterAsGuest(guestB.page);

  await approve(guestA.page);

  // The sandbox holds the decision: a fresh page for the same guest still reads it as active.
  await guestA.page.goto(`${BASE}/console/memory`);
  await expect(guestA.page.getByRole("button", { name: `Open ${PROPOSED}` })).toContainText("Active");

  // Another guest's sandbox never saw it.
  await guestB.page.goto(`${BASE}/console/memory`);
  await expect(guestB.page.getByRole("button", { name: `Open ${PROPOSED}` })).toContainText("Proposed");
  await guestB.page.getByRole("button", { name: `Open ${PROPOSED}` }).click();
  await expect(guestB.page.getByRole("dialog").getByRole("button", { name: `Approve ${PROPOSED}` })).toBeVisible();

  await guestA.context.close();
  await guestB.context.close();
});

test("the banner's Sign in link leaves the guest console for the sign-in page", async ({ page }) => {
  await enterAsGuest(page);
  await page.getByRole("link", { name: "Sign in" }).first().click();
  await page.waitForURL("**/sign-in");
  await expect(page.getByRole("button", { name: "Try it with a sample agent" })).toBeVisible();
});

/** Opens the proposed rule's panel and approves it, waiting for the API's own confirmation. */
async function approve(page: Page) {
  await page.goto(`${BASE}/console/memory`);
  await page.getByRole("button", { name: `Open ${PROPOSED}` }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: `Approve ${PROPOSED}` }).click();
  await expect(panel.getByRole("status")).toContainText("approved. A new current version is in the record.");
  await expect(page.getByRole("button", { name: `Open ${PROPOSED}` })).toContainText("Active");
}

test("guest mode stays inert when it is switched off", async ({ browser }: { browser: Browser }) => {
  test.skip(!process.env.E2E_GUEST_OFF_BASE_URL, "needs E2E_GUEST_OFF_BASE_URL pointing at a guest-off console");
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${process.env.E2E_GUEST_OFF_BASE_URL}/sign-in`);
  await expect(page.getByRole("button", { name: "Try it with a sample agent" })).toHaveCount(0);
  await context.close();
});
