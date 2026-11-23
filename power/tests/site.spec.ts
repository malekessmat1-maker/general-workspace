import { test, expect } from "@playwright/test";
import { fillCheckout } from "./helpers";
import { salePrice } from "../src/lib/sale";
import { formatPrice } from "../src/lib/catalog";

/** What the customer pays (sale price while a sale is on), formatted, and the matching Pay button. */
const $ = (...full: number[]) => formatPrice(Math.round(full.reduce((n, f) => n + salePrice(f), 0) * 100) / 100);
const payBtn = (amount: string) => new RegExp(`Pay ${amount.replace(/[$.]/g, "\\$&")} securely`);

// Run against a server started with POWER_SEED_DEMO=true POWER_ALLOW_DEMO_PAYMENTS=true POWER_ALLOW_DEMO_AGREEMENTS=true.

test("intro opens and hands off to the homepage cards", async ({ page }) => {
  await page.addInitScript(() => ((window as unknown as { __POWER_INTRO_DEBUG: boolean }).__POWER_INTRO_DEBUG = true));
  await page.goto("/?intro");
  await page.getByRole("button", { name: /folder to open/i }).click();
  await page.waitForFunction(() => !!(window as unknown as { __introTl?: unknown }).__introTl);
  await page.evaluate(() => {
    (window as unknown as { __introTl: { play: () => void } }).__introTl.play();
  });
  await expect(page.locator('[data-card-slot="motion"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/Content that commands attention/);
});

test("nav links scroll to sections and pricing carries into the order", async ({ page }) => {
  await page.goto("/#pricing");
  for (const id of ["work", "services", "pricing", "how-it-works", "about", "faq", "contact"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
  await page.getByRole("link", { name: /Choose Long-form Full Power/ }).first().click();
  // POWER's checkout page first, then payment (demo sandbox locally, Kashier when configured).
  await expect(page).toHaveURL(/\/checkout\/long-full$/);
  await expect(page.getByText($(399.99)).first()).toBeVisible();
  await fillCheckout(page);
  await page.getByRole("button", { name: payBtn($(399.99)) }).first().click();
  await expect(page).toHaveURL(/\/pay\/demo\/|checkout\.kashier\.io/, { timeout: 30_000 });
  await expect(page.getByText($(399.99)).first()).toBeVisible();
});

test("all six packages go to payment with the right price", async ({ page }) => {
  const prices: Record<string, string> = {
    "long-starter": $(149.99), "long-growth": $(279.99), "long-full": $(399.99),
    "short-starter": $(149.99), "short-growth": $(239.99), "short-full": $(399.99),
  };
  for (const [id, price] of Object.entries(prices)) {
    await page.goto(`/checkout/${id}`);
    await fillCheckout(page);
    await page.getByRole("button", { name: /Pay \$.* securely/ }).first().click();
    await expect(page).toHaveURL(/\/pay\/demo\//, { timeout: 30_000 });
    await expect(page.getByText(price).first()).toBeVisible();
  }
});

test("clients cannot reach the admin dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("tab", { name: "Log in" }).click();
  await page.fill('input[type="email"]', "client@power.local");
  await page.fill('input[type="password"]', "power-client-demo");
  await page.getByRole("button", { name: /^log in$/i }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
  const res = await page.request.patch("/api/admin/users/x", { data: { role: "admin" } });
  expect(res.status()).toBe(403);
});

test("showcase filters and scrolling never throw a page error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#work");
  await page.waitForTimeout(1500);
  for (const n of ["Content Strategy", "Our Work", "Content Strategy", "Our Work"]) {
    await page.getByRole("button", { name: n, exact: true }).first().click();
    await page.waitForTimeout(120);
  }
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 700);
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("analytics counts visits and plan clicks, and only admins can open it", async ({ browser }) => {
  // A normal browser identity: headless browsers are ignored as bots.
  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" });
  const visitor = await ctx.newPage();
  await visitor.goto("/#pricing");
  await visitor.waitForTimeout(1500);
  await visitor.getByRole("link", { name: /Choose Long-form Growth/ }).first().click();
  await visitor.waitForTimeout(1500);
  await ctx.close();

  const signIn = async (email: string, password: string) => {
    const page = await browser.newPage();
    await page.goto("/login");
    await page.getByRole("tab", { name: "Log in" }).click();
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.getByRole("button", { name: /^log in$/i }).click();
    await page.waitForURL((u) => u.pathname === "/" || /admin/.test(u.pathname));
    return page;
  };

  const admin = await signIn("admin@power.local", "power-admin-demo");
  await admin.goto("/admin/analytics");
  await expect(admin.getByRole("heading", { name: "Analytics" })).toBeVisible();
  await expect(admin.getByText("Choose · Long-form Growth").first()).toBeVisible();
  const visitors = await admin.getByText("Total visitors").locator("..").locator("p").nth(1).innerText();
  expect(Number(visitors.replace(/,/g, ""))).toBeGreaterThan(0);
  await admin.close();

  const pm = await signIn("pm@power.local", "power-pm-demo");
  await pm.goto("/admin/analytics");
  await expect(pm).toHaveURL(/\/admin$/);
  await pm.close();
});

test("try us out: pick single services, see the total, and pay that exact amount", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try us out" }).last().click();
  await expect(page).toHaveURL(/\/try$/);
  await page.getByRole("button", { name: /Add long-form video/ }).click();
  await page.getByRole("button", { name: /Add short-form video/ }).click();
  await page.getByRole("button", { name: /One more Short-form video/ }).click();
  // 79.99 + 2 × 49.99, at sale prices while a sale is on
  const tryTotal = $(79.99, 49.99, 49.99);
  await expect(page.getByText(tryTotal).first()).toBeVisible();
  await page.getByRole("button", { name: /Continue to payment/ }).click();
  await expect(page).toHaveURL(/\/checkout\/try\?items=/);
  await expect(page.getByText(tryTotal).first()).toBeVisible();
  await fillCheckout(page);
  await page.getByRole("button", { name: payBtn(tryTotal) }).first().click();
  await expect(page).toHaveURL(/\/pay\/demo\//, { timeout: 30_000 });
  await expect(page.getByText(tryTotal).first()).toBeVisible();
  // The server prices from its own catalog: unknown items are refused.
  const bad = await page.request.post("/api/checkout/trial", { data: { items: [{ id: "free-stuff", qty: 1 }] } });
  expect(bad.status()).toBe(400);
});

test("checkout needs an email and the Terms box; the note says the code goes to that email", async ({ page }) => {
  await page.goto("/checkout/long-starter");
  await expect(page.getByText("You will receive your client portal code on this email")).toBeVisible();
  await page.getByRole("button", { name: /Pay \$.* securely/ }).first().click();
  await expect(page.getByText("Enter your email — we send your client portal code there.").first()).toBeVisible();
  await page.locator("#checkout-email").fill("buyer@example.com");
  await page.getByRole("button", { name: /Pay \$.* securely/ }).first().click();
  await expect(page.getByText("Please agree to the Terms & Conditions to continue.").first()).toBeVisible();
  await expect(page).toHaveURL(/\/checkout\/long-starter$/);
  // The server refuses too.
  expect((await page.request.post("/api/checkout", { data: { packageId: "long-starter" } })).status()).toBe(400);
  expect((await page.request.post("/api/checkout", { data: { packageId: "long-starter", email: "a@b.co", acceptTerms: false } })).status()).toBe(400);
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: /Terms & Conditions/ })).toBeVisible();
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: /Privacy Policy/ })).toBeVisible();
  await expect(page.getByText("Your card details are entered on Kashier")).toBeVisible();
});

test("sign up creates an account, logs in, and queues a welcome email", async ({ page, browser }) => {
  const email = `new-${Date.now()}@example.com`;
  await page.goto("/login?mode=signup");
  await page.getByLabel("Full name").fill("Nour Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("super-secret-1");
  await page.getByRole("button", { name: /Create my account/ }).click();
  // A website account lands on the home page — never in the client portal or the admin.
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto("/portal");
  await expect(page).toHaveURL(/\/login\?mode=code/);
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
  // Signed-in clients get their email prefilled at checkout.
  await page.goto("/checkout/short-starter");
  await expect(page.locator("#checkout-email")).toHaveValue(email);
  // The welcome email shows in Admin → Emails (logged as "Gmail not connected" until Gmail is connected).
  const admin = await browser.newContext();
  await admin.request.post("/api/auth/admin", { data: { code: process.env.E2E_ADMIN_CODE ?? "" } });
  const ap = await admin.newPage();
  await ap.goto("/admin/emails");
  await expect(ap.getByText(`Welcome → ${email}`)).toBeVisible();
  await admin.close();
});

test("the admin can still open Sign up: /login never redirects to the admin", async ({ page }) => {
  await page.request.post("/api/auth/admin", { data: { code: process.env.E2E_ADMIN_CODE ?? "" } });
  await page.goto("/login?mode=signup");
  await expect(page).toHaveURL(/\/login\?mode=signup/);
  await expect(page.getByRole("button", { name: /Create my account/ })).toBeVisible();
  await expect(page.getByText("You're signed in as")).toBeVisible();
});

test("business services: pick, check out at the starting price, and the server re-prices it", async ({ page }) => {
  await page.goto("/business");
  const card = (n: string) => page.locator("div.rounded-\\[28px\\]").filter({ has: page.getByText(n, { exact: true }) });
  await card("Launch video").getByRole("button").first().click();
  await card("Launch video").getByRole("radio", { name: "1 minute" }).click();
  await card("Website").getByRole("button").first().click();
  // $229.99 + $269.99 starting prices (at sale prices while a sale is on)
  const bizTotal = $(229.99, 269.99);
  const bizBtn = new RegExp(`Checkout · ${bizTotal.replace(/[$.]/g, "\\$&")}`);
  await expect(page.getByRole("link", { name: bizBtn })).toBeVisible();
  await expect(page.getByRole("button", { name: /Email POWER/ })).toBeVisible();
  await page.getByRole("link", { name: bizBtn }).click();
  await expect(page).toHaveURL(/\/checkout\/business\?items=/);
  await expect(page.getByText(bizTotal).first()).toBeVisible();
  await fillCheckout(page);
  await page.getByRole("button", { name: payBtn(bizTotal) }).first().click();
  await expect(page).toHaveURL(/\/pay\/demo\//, { timeout: 30_000 });
  // Unknown services are refused; the browser can't set the price.
  const bad = await page.request.post("/api/checkout/business", { data: { picks: [{ service: "free", option: "x" }], email: "a@b.co", acceptTerms: true } });
  expect(bad.status()).toBe(400);
});

test("Black Friday: half price on cards, checkout shows the discount and charges the sale price", async ({ page }) => {
  test.skip(salePrice(100) === 100, "no sale running");
  await page.goto("/checkout/long-growth");
  await expect(page.getByText(/Black Friday discount/)).toBeVisible();
  await expect(page.getByText("$279.99").first()).toBeVisible(); // struck-through full price
  await expect(page.getByText($(279.99)).first()).toBeVisible();
  await fillCheckout(page);
  await page.getByRole("button", { name: payBtn($(279.99)) }).first().click();
  await expect(page).toHaveURL(/\/pay\/demo\//, { timeout: 30_000 });
  await expect(page.getByText($(279.99)).first()).toBeVisible();
});

test("apply for a free video: button on the home page, form sends the application", async ({ page, browser }) => {
  await page.goto("/free-video");
  await expect(page.getByRole("heading", { name: /Apply for a free video/ })).toBeVisible();
  const email = `fv-${Date.now()}@example.com`;
  await page.getByLabel(/Your name/).fill("Sara Test");
  await page.getByLabel(/^Email/).fill(email);
  await page.getByLabel(/channel or page/).fill("youtube.com/@saratest");
  await page.getByLabel(/Main platform/).selectOption("YouTube");
  await page.getByLabel(/What video would you like/).fill("A 10 minute travel vlog edit with captions and music.");
  await page.getByRole("button", { name: /Apply for a free video/ }).click();
  await expect(page.getByText("Application sent.")).toBeVisible();
  const admin = await browser.newContext();
  await admin.request.post("/api/auth/admin", { data: { code: process.env.E2E_ADMIN_CODE ?? "" } });
  const ap = await admin.newPage();
  await ap.goto("/admin/free-videos");
  await expect(ap.getByText(email)).toBeVisible();
  await ap.goto("/admin/emails");
  await expect(ap.getByText("Free video application → POWER → contact@powerstudios.online").first()).toBeVisible();
  await expect(ap.getByText(`Free video · confirmation → ${email}`)).toBeVisible();
  await admin.close();
});
