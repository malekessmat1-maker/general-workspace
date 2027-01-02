import { test, expect, type Page, type Browser } from "@playwright/test";
import { fillCheckout } from "./helpers";
import { readFileSync, existsSync } from "node:fs";
import { featuresFor, PACKAGES, FEATURE_KEYS } from "../src/lib/catalog";

// Server must run with POWER_ALLOW_DEMO_PAYMENTS=true; set E2E_ADMIN_CODE to the server's ADMIN_ACCESS_CODE.
const ADMIN_CODE = process.env.E2E_ADMIN_CODE ?? "";

const EXPECTED: Record<string, string[]> = {
  "long-starter": ["captions", "color_grading", "motion_graphics"],
  "long-growth": ["captions", "color_grading", "motion_graphics", "scripts"],
  "long-full": ["captions", "color_grading", "motion_graphics", "animations", "scripts", "hooks"],
  "short-starter": ["captions", "color_grading", "motion_graphics"],
  "short-growth": ["captions", "color_grading", "motion_graphics", "scripts"],
  "short-full": ["captions", "color_grading", "motion_graphics", "scripts", "posting"],
};

test.describe.configure({ mode: "serial" });

test("feature table: every package gets exactly what it paid for", () => {
  for (const p of PACKAGES) expect([...featuresFor(p.id)].sort(), p.id).toEqual([...EXPECTED[p.id]].sort());
  expect(featuresFor("unknown")).toEqual([]);
  expect(FEATURE_KEYS).toContain("animations");
});

/** Buy through the real checkout path (demo sandbox) and land in BOOSTER. Returns code + project id. */
async function buy(page: Page, packageId: string) {
  await page.goto(`/checkout/${packageId}`);
  await fillCheckout(page);
  await page.getByRole("button", { name: /Pay \$.* securely/ }).first().click();
  await page.waitForURL(/\/pay\/demo\//, { timeout: 30_000 });
  await page.getByRole("button", { name: /Simulate success/ }).click();
  await page.waitForURL(/\/welcome\//, { timeout: 30_000 });
  const code = (await page.locator("[data-portal-code]").innerText()).trim();
  expect(code).toMatch(/^PWR-[2-9A-Z]{4}-[2-9A-Z]{4}(-[2-9A-Z]{4})?$/);
  await page.getByRole("button", { name: /Enter BOOSTER/ }).click();
  await page.waitForURL(/\/portal\/projects\//);
  const projectId = page.url().split("/portal/projects/")[1].split(/[?#]/)[0];
  return { code, projectId };
}

async function nodesOnPage(page: Page) {
  await page.getByRole("tab", { name: /Progress/ }).click();
  await expect(page.locator("[data-node]").first()).toBeVisible();
  return (await page.locator("[data-node]").evaluateAll((els) => els.map((e) => e.getAttribute("data-node")!))).sort();
}

const bought: Record<string, { code: string; projectId: string }> = {};

for (const pkg of Object.keys(EXPECTED)) {
  test(`${pkg}: buy → portal code → BOOSTER shows exactly its nodes and style-test steps`, async ({ page }) => {
    bought[pkg] = await buy(page, pkg);
    // Uploads are locked until the style test is done.
    await page.getByRole("tab", { name: /Uploads/ }).click();
    await expect(page.getByText("Finish the style test first")).toBeVisible();
    // The lock screen's button takes them straight to the style test.
    await page.getByRole("link", { name: /Start the style test/ }).click();
    await expect(page.getByRole("tab", { name: /Style test/ })).toHaveAttribute("aria-selected", "true");
    const steps = page.getByRole("list", { name: "Style test steps" }).getByRole("listitem");
    // Every client gets the animations question (on packages without it, "yes" asks POWER for a quote).
    await expect(steps).toHaveCount(7);
    // Progress nodes: exactly the package's features, nothing extra.
    expect(await nodesOnPage(page)).toEqual([...EXPECTED[pkg]].sort());
    // API snapshot agrees.
    const snap = await (await page.request.get(`/api/booster/${bought[pkg].projectId}/progress`)).json();
    expect(snap.nodes.map((n: { key: string }) => n.key).sort()).toEqual([...EXPECTED[pkg]].sort());
  });
}

test("style test: completes, unlocks uploads; server enforces animation rules", async ({ page }) => {
  const { projectId } = await buy(page, "long-full");
  const api = (body: object) => page.request.post(`/api/booster/${projectId}/style-test`, { data: body });
  // Upload is refused server-side before the test.
  const early = await page.request.post("/api/uploads", { data: { projectId, filename: "a.mp4", mime: "video/mp4", size: 10, folder: "General" } });
  expect(early.status()).toBe(403);
  // Missing the animations answer on an animations package → rejected.
  expect((await api({ editingLevel: "medium", captions: "karaoke", motionGraphics: "type-2", sfx: true, referenceMode: "links", referenceLinks: ["https://youtu.be/dQw4w9WgXcQ"] })).status()).toBe(400);
  // Missing the sound effects answer → rejected.
  expect((await api({ editingLevel: "medium", captions: "karaoke", motionGraphics: "type-2", animations: true, referenceMode: "links", referenceLinks: ["https://youtu.be/dQw4w9WgXcQ"] })).status()).toBe(400);
  // Not a YouTube link → rejected.
  expect((await api({ editingLevel: "medium", captions: "karaoke", motionGraphics: "type-2", animations: true, sfx: false, referenceMode: "links", referenceLinks: ["https://example.com/x"] })).status()).toBe(400);

  // Do it through the UI.
  await page.reload();
  await page.getByRole("tab", { name: /Style test/ }).click();
  await page.getByRole("radio", { name: /Medium — Dynamic/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("radio", { name: /Karaoke Highlight/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("radio", { name: /Custom/ }).click();
  // Custom needs a description.
  await expect(page.getByRole("button", { name: /Continue/ })).toBeDisabled();
  await page.getByLabel(/Describe the motion graphics you want/).fill("Clean lower thirds in my brand red, nothing flashy.");
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.getByRole("button", { name: /Continue/ })).toBeDisabled();
  await page.getByRole("radio", { name: /No sound effects/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("radio", { name: /Yes, I want animations/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  // Brand visuals are optional: continue without uploading.
  await expect(page.getByRole("heading", { name: "Upload your brand visuals" })).toBeVisible();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("radio", { name: /Send YouTube links/ }).click();
  await page.fill("#ref-links", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await page.getByLabel(/Anything else we should know/).fill("Keep the pacing calm.");
  await page.getByRole("button", { name: /Finish style test/ }).click();
  await expect(page.getByText("Your style is locked in")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Clean lower thirds in my brand red, nothing flashy.")).toBeVisible();
  await page.getByRole("tab", { name: /Uploads/ }).click();
  await expect(page.getByText("Send us your footage")).toBeVisible();

  // Short-form Starter must not accept an animations answer.
  const short = bought["short-starter"];
  expect(short).toBeTruthy();
});

test("short package can ask for animations (POWER quotes it), and must answer", async ({ page }) => {
  const { projectId } = await buy(page, "short-starter");
  const base = { editingLevel: "light", captions: "minimal", motionGraphics: "type-1", sfx: true, referenceMode: "links", referenceLinks: ["https://youtu.be/dQw4w9WgXcQ"] };
  expect((await page.request.post(`/api/booster/${projectId}/style-test`, { data: base })).status()).toBe(400);
  expect((await page.request.post(`/api/booster/${projectId}/style-test`, { data: { ...base, animations: true } })).status()).toBe(200);
});

async function adminPage(browser: Browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("tab", { name: "Client code" }).click();
  await page.fill('input[name="code"]', ADMIN_CODE);
  await page.getByRole("button", { name: /Open my portal/ }).click();
  await page.waitForURL(/\/admin/);
  return page;
}

test("admin code opens the studio; admin connects a node and the client sees it live", async ({ browser, page }) => {
  const { projectId } = await buy(page, "long-growth");
  await page.getByRole("tab", { name: /Progress/ }).click();
  await expect(page.locator('[data-node="captions"]')).toHaveAttribute("data-connected", "false");

  const admin = await adminPage(browser);
  // Extra nodes the client didn't pay for are rejected by the server.
  const bad = await admin.request.post(`/api/booster/${projectId}/progress`, { data: { node: "animations", connected: true } });
  expect(bad.status()).toBe(400);

  await admin.goto(`/portal/projects/${projectId}#progress`);
  await expect(admin.locator("[data-port]").first()).toBeVisible();
  // Drag the captions cable into DONE.
  const port = admin.locator('[data-port="captions"]');
  const done = admin.locator("[data-done] rect").last();
  await done.scrollIntoViewIfNeeded();
  const pb = (await port.boundingBox())!;
  const db = (await done.boundingBox())!;
  await admin.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await admin.mouse.down();
  await admin.mouse.move((pb.x + db.x) / 2, (pb.y + db.y) / 2, { steps: 8 });
  await admin.mouse.move(db.x + db.width / 2, db.y + db.height / 2, { steps: 8 });
  await admin.mouse.up();
  await expect(admin.locator('[data-node="captions"]')).toHaveAttribute("data-connected", "true");

  // Client sees it without reloading.
  await expect(page.locator('[data-node="captions"]')).toHaveAttribute("data-connected", "true", { timeout: 8_000 });

  // Progress update shows up live too.
  await admin.getByLabel("Message to the client").fill("Captions done — starting color");
  await admin.getByLabel("Link for the client").fill("https://drive.google.com/file/d/preview-cut");
  await admin.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Captions done — starting color").first()).toBeVisible({ timeout: 8_000 });
  await expect(page.getByRole("link", { name: "Open link" }).first()).toHaveAttribute("href", "https://drive.google.com/file/d/preview-cut");

  // Clients can't connect nodes themselves.
  const clientTry = await page.request.post(`/api/booster/${projectId}/progress`, { data: { node: "color_grading", connected: true } });
  expect(clientTry.status()).toBe(403);
  await admin.context().close();
});

test("clients can't open another client's BOOSTER", async ({ page }) => {
  const a = bought["long-starter"];
  const b = bought["short-full"];
  await page.goto("/login");
  await page.getByRole("tab", { name: "Client code" }).click();
  await page.fill('input[name="code"]', a.code);
  await page.getByRole("button", { name: /Open my portal/ }).click();
  await page.waitForURL(/\/portal\/projects\//);
  expect(page.url()).toContain(a.projectId);
  const res = await page.goto(`/portal/projects/${b.projectId}`);
  expect(res?.status()).toBe(404);
  expect((await page.request.get(`/api/booster/${b.projectId}/progress`)).status()).toBe(403);
  expect((await page.request.get(`/api/booster/${b.projectId}/stream`)).status()).toBe(403);
});

test("pre-issued codes: inactive until a package is assigned, then open their own portal", async ({ browser, page }) => {
  const file = process.env.E2E_CODES_FILE;
  test.skip(!file || !existsSync(file), "set E2E_CODES_FILE to the plaintext code list to run this test");
  const codes: { label: string; code: string }[] = JSON.parse(readFileSync(file!, "utf8"));
  const { label, code } = codes[codes.length - 1];

  const login = async (c: string) => page.request.post("/api/auth/code", { data: { code: c } });
  const r1 = await login(code);
  if (r1.status() === 403) {
    const admin = await adminPage(browser);
    await admin.goto("/admin/codes");
    const lookup = code.split("-")[1];
    const r = await admin.request.patch(`/api/admin/codes/${lookup}`, { data: { packageId: "short-full" } });
    expect(r.ok()).toBeTruthy();
    await admin.context().close();
  }
  // Tampered secret is rejected.
  const wrong = code.slice(0, -1) + (code.endsWith("Z") ? "Y" : "Z");
  expect((await login(wrong)).status()).toBe(401);

  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("tab", { name: "Client code" }).click();
  await page.fill('input[name="code"]', code.toLowerCase().replace(/-/g, " "));
  await page.getByRole("button", { name: /Open my portal/ }).click();
  await page.waitForURL(/\/portal\/projects\//);
  expect(await nodesOnPage(page)).toEqual([...EXPECTED["short-full"]].sort());
  expect(label).toMatch(/^P\d{3}$/);
});
