import { test, expect } from "@playwright/test";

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
  await expect(page.getByText("56,299").first()).toBeVisible();
  await page.getByRole("button", { name: /Pay 56,299 EGP securely/ }).first().click();
  await expect(page).toHaveURL(/\/pay\/demo\/|checkout\.kashier\.io/, { timeout: 30_000 });
  await expect(page.getByText("EGP 56,299").first()).toBeVisible();
});

test("all six packages go to payment with the right price", async ({ page }) => {
  const prices: Record<string, string> = {
    "long-starter": "EGP 28,099", "long-growth": "EGP 42,199", "long-full": "EGP 56,299",
    "short-starter": "EGP 5,599", "short-growth": "EGP 14,099", "short-full": "EGP 28,099",
  };
  for (const [id, price] of Object.entries(prices)) {
    await page.goto(`/checkout/${id}`);
    await page.getByRole("button", { name: /Pay .* EGP securely/ }).first().click();
    await expect(page).toHaveURL(/\/pay\/demo\//, { timeout: 30_000 });
    await expect(page.getByText(price).first()).toBeVisible();
  }
});

test("clients cannot reach the admin dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("tab", { name: "Email" }).click();
  await page.fill('input[type="email"]', "client@power.local");
  await page.fill('input[type="password"]', "power-client-demo");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/portal/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/portal/);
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
    await page.getByRole("tab", { name: "Email" }).click();
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/admin|portal/);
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
  // 4,499 + 2 × 2,799
  await expect(page.getByText("EGP 10,097").first()).toBeVisible();
  await page.getByRole("button", { name: /Continue to payment/ }).click();
  await expect(page).toHaveURL(/\/checkout\/try\?items=/);
  await expect(page.getByText("10,097").first()).toBeVisible();
  await page.getByRole("button", { name: /Pay 10,097 EGP securely/ }).first().click();
  await expect(page).toHaveURL(/\/pay\/demo\//, { timeout: 30_000 });
  await expect(page.getByText("EGP 10,097").first()).toBeVisible();
  // The server prices from its own catalog: unknown items are refused.
  const bad = await page.request.post("/api/checkout/trial", { data: { items: [{ id: "free-stuff", qty: 1 }] } });
  expect(bad.status()).toBe(400);
});
