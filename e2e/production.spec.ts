import { expect, test } from "@playwright/test";
import { readState, type E2EState } from "./state";

/**
 * Production checks per route: title, description, favicon and OG tags; security headers with a
 * nonce CSP and no CSP violations or other console errors; health, 404 and static caching.
 */
let s: E2EState;
test.beforeAll(() => {
  s = readState();
});

const ROUTES: [path: string, title: RegExp][] = [
  ["/", /^prior · memory and tracing for trading agents$/],
  ["/sign-in", /^Sign in · prior$/],
  ["/console/overview", /^Overview · Prior console$/],
  ["/console/cases", /^Cases · Prior console$/],
  ["/console/memory", /^Memory · Prior console$/],
  ["/console/keys", /^API keys · Prior console$/],
];

for (const [path, title] of ROUTES) {
  test(`${path} has its title, meta, headers and no console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${s.baseURL}${path}`);
    expect(res?.status()).toBe(200);
    const h = res!.headers();
    expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("connect-src 'self'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /favicon\.svg/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", new RegExp(`^https?://.+/img/prior-band-art\\.jpg$`));
    if (path.startsWith("/console")) await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(errors, "console errors (incl. CSP violations)").toEqual([]);
    expect(await page.content()).not.toContain(s.key);
  });
}

test("/api/healthz reports the API reachable and leaks nothing", async ({ request }) => {
  const res = await request.get(`${s.baseURL}/api/healthz`);
  expect(res.status()).toBe(200);
  const text = await res.text();
  expect(JSON.parse(text)).toMatchObject({ status: "ok", mode: "live", api: { reachable: true } });
  expect(text).not.toContain(s.key);
  expect(text).not.toContain(s.apiURL);
  expect(res.headers()["cache-control"]).toBe("no-store");
});

test("unknown pages show the 404 page", async ({ page }) => {
  const res = await page.goto(`${s.baseURL}/console/does-not-exist`);
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page does not exist." })).toBeVisible();
  await expect(page).toHaveTitle(/^Page not found · prior$/);
});

test("build assets are cached immutable; proxy reads keep their short rules", async ({ page, request }) => {
  const scripts: string[] = [];
  page.on("response", (r) => r.url().includes("/_next/static/") && scripts.push(r.url()));
  await page.goto(`${s.baseURL}/`);
  expect(scripts.length).toBeGreaterThan(0);
  const asset = await request.get(scripts[0]!);
  expect(asset.headers()["cache-control"]).toMatch(/max-age=31536000.*immutable|immutable.*max-age=31536000/);
  expect((await request.get(`${s.baseURL}/api/prior/v1/keys`)).headers()["cache-control"]).toBe("no-store");
  expect((await request.get(`${s.baseURL}/api/prior/v1/cases?limit=5`)).headers()["cache-control"]).toMatch(/private, max-age=\d+/);
});
