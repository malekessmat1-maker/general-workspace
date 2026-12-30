/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// What is chosen for a new edit survives a refresh, a closed tab and a slow connection, and the button says what is missing. Makes no film.
//   RAW=long.mp4 SMALL=short.mp4 EMAIL=... PROFILE=... node nothing-is-lost.cjs     (an example film of the account is tried when there is one)
const { open, B, out, rows: begin } = require("./lib.cjs"); const fs = require("node:fs");
const O = out(process.env.NAME || "lost"), { rows, ok } = begin();
const { RAW, SMALL } = process.env, path = require("node:path"), called = (f) => path.basename(f);
(async () => {
  const { b, p } = await open();
  const text = async () => (await p.innerText("main")).replace(/\s+/g, " ");
  const fresh = async () => { await p.evaluate(() => { sessionStorage.clear(); localStorage.removeItem("era-genesis-draft"); }); await p.goto(B + "/genesis/new"); await p.waitForSelector("[data-testid=file-input]:not([disabled])", { state: "attached" }); await p.waitForTimeout(800); };
  try {
    // 1 refresh in the middle of an upload
    await fresh();
    let hold = true; await p.route("**/uploads/pieces/**", async (r) => { if (r.request().method() === "PUT" && hold) { await new Promise((d) => setTimeout(d, 4000)); } return r.continue().catch(() => {}); });
    await p.setInputFiles("[data-testid=file-input]", RAW); await p.fill("#prompt", "Make this a luxurious educational podcast"); await p.waitForTimeout(2500);
    await p.reload(); await p.waitForTimeout(3000); let t = await text(); await p.screenshot({ path: O + "1-refresh.png" });
    ok("refresh in mid-upload: the page still names the file", t.includes(called(RAW)) && /choose it again/i.test(t), t.slice(0, 220));
    ok("and the words are kept", (await p.inputValue("#prompt")).startsWith("Make this a lux"));
    hold = false; await p.unroute("**/uploads/pieces/**");
    await p.locator("main button[type=submit]").last().click(); await p.waitForTimeout(500);
    ok("the edit does not start without it", p.url().endsWith("/genesis/new") && /not here yet/.test(await text()));
    await p.setInputFiles("[data-testid=file-input]", RAW); await p.waitForSelector("[data-testid=uploads] li[data-state=ready]", { timeout: 60000 });
    ok("chosen again there is one line for it, and it arrives", (await p.locator("[data-testid=uploads] li").count()) === 1);
    // 2 the tab is closed and the page opened again
    await fresh(); await p.setInputFiles("[data-testid=file-input]", SMALL); await p.fill("#prompt", "calm"); await p.waitForSelector("[data-testid=uploads] li[data-state=ready]", { timeout: 60000 }); await p.waitForTimeout(500);
    const q = await b.newPage(); await q.goto(B + "/genesis/new"); await q.waitForTimeout(3000);
    ok("the same page in a new tab has the finished upload", (await q.innerText("main")).includes(called(SMALL))); await q.close();
    // 3 what the button says when it cannot be pressed
    await fresh(); const btn = p.locator("main button[type=submit]").last(); await p.fill("#prompt", "Make this a luxurious educational podcast");
    const off = await btn.isDisabled(); if (!off) await btn.click(); await p.waitForTimeout(400); const why = (await btn.locator("xpath=..").innerText()).trim();
    ok("without a video the button says what is missing", !off && /add a video/i.test(why), `disabled=${off} "${why}"`);
    // 4 an example survives a refresh
    const refs = await p.evaluate(async () => (await (await fetch("/api/genesis/engine/references")).json()));
    if (refs.references?.length) { await p.locator("[data-testid=reference] select").selectOption(refs.references[0].reference_id); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(3500);
      ok("the chosen example is still chosen after a refresh", (await p.locator("[data-testid=reference] select").inputValue()) === refs.references[0].reference_id); } else console.log("SKIP no example yet");
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); }
  fs.writeFileSync(O + "lost.json", JSON.stringify(rows, null, 1)); await b.close();
})();
