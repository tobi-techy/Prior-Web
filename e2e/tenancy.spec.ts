import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

/**
 * Two people sign up, each gets a console of their own, and no page or response ever carries a token
 * beyond the one-time key response.
 *
 * Needs an AUTH_MODE=multi console and nothing else: a prior serve bootstrapped with
 * PRIOR_BOOTSTRAP_SERVICE_KEY, a Postgres the console can reach, and a magic-link transport that
 * appends one JSON line {"to": "a@b.com", "url": "https://…/api/auth/magic-link/verify?…"} per mail
 * to E2E_MAILBOX (the console's EMAIL_TRANSPORT=file sender writes one object per line, with the
 * link in `text`; the token rides in the fragment, so a fetch of the URL spends nothing). PRIOR_TEST_MULTI=1 is the switch: without it the file skips before reading anything,
 * so the single-mode run never depends on multi-tenant infrastructure.
 */
const ENABLED = process.env.PRIOR_TEST_MULTI === "1";
const BASE = (process.env.E2E_MULTI_BASE_URL ?? "").replace(/\/$/, "");
const MAILBOX = process.env.E2E_MAILBOX ?? "";
const ready = ENABLED && BASE.length > 0 && MAILBOX.length > 0;

// Any Prior token, of any kind. It may appear in a page only as the one-time create response.
const TOKEN = /\bpr_(?:test|live|ses|svc|user|boot)_[A-Za-z0-9_-]{20,}/;

const uniq = () => Math.random().toString(36).slice(2, 8);

/** The first http(s) link in a mail body, without the trailing punctuation prose leaves on it. */
function firstLink(body: string | undefined): string | undefined {
  const match = body?.match(/https?:\/\/[^\s"'<>]+/);
  return match ? match[0].replace(/[.,;)]+$/, "").replace(/&amp;/g, "&") : undefined;
}

/** The verification link for one address, from the transport's mailbox file. */
async function linkFor(email: string, timeoutMs = 20_000): Promise<string> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (existsSync(MAILBOX)) {
      const lines = readFileSync(MAILBOX, "utf8").split("\n").filter(Boolean);
      for (const line of [...lines].reverse()) {
        try {
          const mail = JSON.parse(line) as { to?: string; email?: string; url?: string; link?: string; text?: string; html?: string };
          const to = mail.to ?? mail.email;
          const url = mail.url ?? mail.link ?? firstLink(mail.text) ?? firstLink(mail.html);
          if (to === email && url) return url;
        } catch {}
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no magic link for ${email} in ${MAILBOX}`);
}

interface Watched {
  bodies: { url: string; method: string; body: Promise<string> }[];
  errors: string[];
}

function watch(page: Page): Watched {
  const w: Watched = { bodies: [], errors: [] };
  page.on("console", (m) => m.type() === "error" && w.errors.push(m.text()));
  page.on("pageerror", (e) => w.errors.push(String(e)));
  page.on("response", (r) => {
    if (!r.url().startsWith(BASE)) return;
    w.bodies.push({ url: r.url(), method: r.request().method(), body: r.text().catch(() => "") });
  });
  return w;
}

/** Every token-bearing body except the one-time POST /v1/keys answer. */
async function leakedBodies(w: Watched): Promise<string[]> {
  const out: string[] = [];
  for (const b of w.bodies) {
    const text = await b.body;
    if (TOKEN.test(text) && !(b.method === "POST" && b.url.endsWith("/api/prior/v1/keys"))) out.push(`${b.method} ${b.url}`);
  }
  return out;
}

/** Sign in by magic link, then run step 1 of onboarding. Returns once the key step is on screen. */
async function signUp(page: Page, email: string, agentName: string) {
  const asked = await page.request.post(`${BASE}/api/auth/sign-in/magic-link`, {
    headers: { origin: BASE },
    data: { email, callbackURL: "/onboarding" },
  });
  expect(asked.ok(), `magic-link request for ${email}`).toBeTruthy();
  await page.goto(await linkFor(email));
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/onboarding(?!\/ready)/, { timeout: 15_000 });
  await page.getByLabel("Name your agent").fill(agentName);
  await page.getByRole("button", { name: "Create agent and key" }).click();
  await expect(page.getByRole("heading", { name: `Your key for ${agentName}` })).toBeVisible({ timeout: 15_000 });
}

test.describe("console tenancy", () => {
  test.skip(
    !ready,
    ENABLED
      ? "set E2E_MULTI_BASE_URL and E2E_MAILBOX to run against an AUTH_MODE=multi console"
      : "set PRIOR_TEST_MULTI=1 (with E2E_MULTI_BASE_URL and E2E_MAILBOX) to run the multi-tenant suite",
  );

  test("two people, two agents, one key each, and no token on the page", async ({ browser }) => {
    writeFileSync(MAILBOX, "");
    const a = `a-${uniq()}@prior.test`;
    const b = `b-${uniq()}@prior.test`;
    const agentA = `alpha-${uniq()}`;
    const agentB = `beta-${uniq()}`;

    const ctxA = await browser.newContext();
    const pageA = await ctxA.newPage();
    const watchA = watch(pageA);

    await signUp(pageA, a, agentA);

    // Step 2: the first key is made with the defaults and shown once.
    const shown = pageA.locator(".au-key__val");
    await expect(shown).toBeVisible({ timeout: 15_000 });
    const token = (await shown.textContent())?.trim() ?? "";
    expect(token).toMatch(TOKEN);

    // Step 3: the snippet is filled in with that key, and the console loads for the new agent.
    await expect(pageA).toHaveURL(/\/onboarding/);
    await pageA.getByRole("button", { name: `I copied it, connect ${agentA}` }).click();
    await pageA.getByRole("link", { name: "Skip, I'll connect later" }).click();
    await expect(pageA.locator('aside[aria-label="Console"]')).toBeVisible({ timeout: 20_000 });
    await expect(pageA.getByRole("button", { name: `Agent: ${agentA}` })).toBeVisible();

    // A reload of the console shows no token: the console never stored it.
    await pageA.goto(`${BASE}/console/keys`);
    await expect(pageA.locator('aside[aria-label="Console"]')).toBeVisible({ timeout: 20_000 });
    expect(await pageA.content()).not.toMatch(TOKEN);

    // Second person, second account, second agent.
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    const watchB = watch(pageB);
    await signUp(pageB, b, agentB);
    await pageB.getByRole("button", { name: `I copied it, connect ${agentB}` }).click();
    await pageB.getByRole("link", { name: "Skip, I'll connect later" }).click();
    await expect(pageB.locator('aside[aria-label="Console"]')).toBeVisible({ timeout: 20_000 });
    await pageB.getByRole("button", { name: `Agent: ${agentB}` }).click();
    await expect(pageB.getByRole("menu")).toBeVisible();
    expect(await pageB.getByRole("menu").textContent()).not.toContain(agentA);
    expect(await pageB.content()).not.toContain(agentA);

    // Nothing either person loaded carried a token, and neither page logged an error.
    expect(await leakedBodies(watchA)).toEqual([]);
    expect(await leakedBodies(watchB)).toEqual([]);
    expect(watchA.errors).toEqual([]);
    expect(watchB.errors).toEqual([]);

    // Sign out drops the session and the console goes back to sign-in.
    await pageA.getByRole("button", { name: `Account: ${a}` }).click();
    await pageA.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(pageA).toHaveURL(/\/sign-in/, { timeout: 15_000 });
    await pageA.goto(`${BASE}/console/overview`);
    await expect(pageA).toHaveURL(/\/sign-in/, { timeout: 15_000 });

    await ctxA.close();
    await ctxB.close();
    rmSync(MAILBOX, { force: true });
  });

  test("the proxy answers 401 without a session", async ({ request }) => {
    const res = await request.get(`${BASE}/api/prior/v1/cases`);
    expect(res.status()).toBe(401);
    expect(await res.text()).not.toMatch(TOKEN);
  });
});
