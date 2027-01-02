import { test, expect, type Browser } from "@playwright/test";
import { fillCheckout } from "./helpers";

// Every paying customer must get their OWN working client code, for the plan they paid for — never another client's.
// Server: POWER_ALLOW_DEMO_PAYMENTS=true, E2E_ADMIN_CODE = ADMIN_ACCESS_CODE.
test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => isMobile, "desktop only");

const PLANS = [
  { path: "/checkout/long-starter", plan: "Long-form Starter", videos: 4 },
  { path: "/checkout/long-growth", plan: "Long-form Growth", videos: 8 },
  { path: "/checkout/long-full", plan: "Long-form Full Power", videos: 12 },
  { path: "/checkout/short-starter", plan: "Short-form Starter", videos: 0 },
  { path: "/checkout/short-growth", plan: "Short-form Growth", videos: 0 },
  { path: "/checkout/short-full", plan: "Short-form Full Power", videos: 0 },
  { path: "/checkout/try?items=short-video:2,motion-graphic:1", plan: "Try POWER", videos: 0 },
  { path: "/checkout/business?items=launch-video:60s,website:landing", plan: "Business", videos: 0 },
];

type Bought = { email: string; plan: string; code: string; projectId: string; orderId: string };
const bought: Bought[] = [];
const run = Date.now().toString(36);

async function buyAs(browser: Browser, path: string, email: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(path);
  await fillCheckout(page, email);
  await page.getByRole("button", { name: /Pay \$.* securely/ }).first().click();
  await page.waitForURL(/\/pay\/demo\//, { timeout: 30_000 });
  await page.getByRole("button", { name: /Simulate success/ }).click();
  await page.waitForURL(/\/welcome\//, { timeout: 30_000 });
  const orderId = page.url().split("/welcome/")[1].split(/[?#]/)[0];
  const code = (await page.locator("[data-portal-code]").innerText()).trim();
  await expect(page.getByText(`emailed your client code and invoice to ${email}`)).toBeVisible();
  await ctx.close();
  return { code, orderId };
}

test("eight customers buy every plan (and business services) at the same time", async ({ browser }) => {
  const results = await Promise.all(
    PLANS.map(async (p, i) => {
      const email = `client${i + 1}-${run}@example.com`;
      const r = await buyAs(browser, p.path, email);
      return { email, plan: p.plan, code: r.code, orderId: r.orderId, projectId: "" };
    }),
  );
  bought.push(...results);
  // Every customer got a different code.
  expect(new Set(bought.map((b) => b.code)).size).toBe(PLANS.length);
});

test("the emailed code is the customer's own code, for the plan they paid, and passed the safety check", async ({ browser }) => {
  const admin = await browser.newContext();
  await admin.request.post("/api/auth/admin", { data: { code: process.env.E2E_ADMIN_CODE ?? "" } });
  const ledger: { email: string; code: string; plan: string; orderId: string; projectId: string; status: string; check: string; checkNote: string; bodyText: string | null }[] = await (
    await admin.request.get("/api/admin/emails/codes?format=json")
  ).json();
  for (const b of bought) {
    const rows = ledger.filter((r) => r.orderId === b.orderId);
    expect(rows, `one purchase email for ${b.email}`).toHaveLength(1);
    const row = rows[0];
    expect(row.email).toBe(b.email);
    expect(row.code).toBe(b.code); // the code shown after payment = the code emailed
    expect(row.plan).toContain(b.plan.replace("Try POWER", "Try POWER"));
    expect(row.status).not.toBe("blocked");
    expect(row.check, row.checkNote).toBe("ok");
    // The email text itself carries this code — and no other customer's code.
    expect(row.bodyText).toContain(`YOUR CLIENT PORTAL CODE: ${b.code}`);
    for (const other of bought.filter((o) => o !== b)) expect(row.bodyText).not.toContain(other.code);
    b.projectId = row.projectId;
  }
  // The CSV export has every one of them.
  const csv = await (await admin.request.get("/api/admin/emails/codes")).text();
  for (const b of bought) expect(csv).toContain(b.code);
  await admin.close();
});

test("each emailed code opens only its own BOOSTER", async ({ browser }) => {
  for (const b of bought) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const r = await page.request.post("/api/auth/code", { data: { code: b.code } });
    expect(r.ok(), `${b.plan} code logs in`).toBeTruthy();
    expect((await r.json()).redirect).toBe(`/portal/projects/${b.projectId}`);
    await page.goto(`/portal/projects/${b.projectId}`);
    await expect(page.getByText(b.code).first()).toBeVisible();
    // Every other customer's BOOSTER stays closed.
    for (const other of bought.filter((o) => o !== b)) {
      expect((await page.goto(`/portal/projects/${other.projectId}`))?.status(), `${b.plan} cannot open ${other.plan}`).toBe(404);
      expect((await page.request.get(`/api/booster/${other.projectId}/progress`)).status()).toBe(403);
    }
    await ctx.close();
  }
});
