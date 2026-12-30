/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// The shape of a new edit: nothing is marked before somebody chooses, and a pressed or written one reaches the engine as their
// choice, also after a refresh. Makes no film: the order is stopped on its way.   RAW=short.mp4 EMAIL=... PROFILE=... node shape-is-chosen.cjs
const { open, B, out, rows: begin } = require("./lib.cjs"); const O = out("shape"), { rows, ok } = begin();
(async () => {
  const { b, p } = await open();
  const sent = [];
  await p.route("**/engine/projects", (r) => (r.request().method() === "POST" ? (sent.push(r.request().postDataJSON()), r.fulfill({ status: 503, json: { error: "stopped by the check" } })) : r.continue()));
  const marked = () => p.locator("fieldset:has(legend:text-is('Shape')) input:checked").count();
  const order = async () => { const n = sent.length; await p.locator("main button[type=submit]").last().click(); for (let i = 0; i < 60 && sent.length === n; i++) await p.waitForTimeout(500); const s = sent[n] || {}; return `${s.aspect_ratio} ${s.aspect_chosen === true}`; };
  const press = (name) => p.locator("fieldset:has(legend:text-is('Shape')) label", { hasText: name }).first().click();
  try {
    await p.goto(B + "/genesis/new"); await p.evaluate(() => { sessionStorage.clear(); localStorage.removeItem("era-genesis-draft"); });
    await p.goto(B + "/genesis/new"); await p.waitForSelector("[data-testid=file-input]:not([disabled])", { state: "attached" });
    await p.setInputFiles("[data-testid=file-input]", process.env.RAW); await p.waitForSelector("[data-testid=uploads] li[data-state=ready]", { timeout: 120000 });
    await p.fill("#prompt", "Make it calm");
    ok("no shape is marked before one is chosen", (await marked()) === 0 && (await p.locator("[data-testid=shape-open]").isVisible())); await p.screenshot({ path: O + "open.png", fullPage: true });
    const none = await order(); ok("nobody chose: the engine may", none === "9:16 false", none);
    await press("Tall"); await p.waitForTimeout(400); const tall = await order(); ok("Tall was pressed, and the engine is told", (await marked()) === 1 && tall === "9:16 true", tall);
    await p.waitForTimeout(600); await p.reload(); await p.waitForSelector("[data-testid=uploads] li[data-state=ready]", { timeout: 60000 }); await p.waitForTimeout(1500);
    const again = await order(); ok("after a refresh it is still their choice", (await marked()) === 1 && again === "9:16 true", again);
    await press("Wide"); const wide = await order(); ok("Wide", wide === "16:9 true", wide);
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); await p.screenshot({ path: O + "error.png" }); }
  await b.close(); process.exit(rows.every((r) => r.pass) ? 0 : 1);
})();
