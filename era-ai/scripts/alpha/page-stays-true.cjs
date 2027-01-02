/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// The page of a finished edit when answers fail, come late or a film is being made: the box stays, the state is true, questions pass.
// Nothing of the edit is changed: what the engine answers is altered on its way to the page.   PROJ=... EMAIL=... PROFILE=... node page-stays-true.cjs
const { open, B, out, rows: begin } = require("./lib.cjs"); const fs = require("node:fs");
const O = out("page-stays-true"), { rows, ok } = begin(), P = process.env.PROJ;
const one = (u) => new URL(u).pathname.endsWith("/engine/projects/" + P);
const working = async (r) => { try { const a = await r.fetch(); const d = await a.json(); return r.fulfill({ response: a, json: { ...d, project: { ...d.project, state: "rendering" }, job: { kind: "revise", status: "running" } } }); } catch { /* the page went on meanwhile */ } };
(async () => {
  const { b, p } = await open();
  const room = async () => { await p.goto(B + "/genesis/" + P); await p.waitForSelector("[data-testid=edit-room]"); };
  const busy = () => p.locator("[data-testid=edit-room]").getAttribute("data-busy");
  try {
    // 1. the list of versions fails once
    let lost = 0; await p.route("**/versions", (r) => (lost++ ? r.continue() : r.fulfill({ status: 502, json: { error: "x" } })));
    await room(); ok("one failed answer does not take the box for changes away", await p.waitForSelector("#ask", { timeout: 9000 }).then(() => true, () => false), `${lost} tries`); await p.screenshot({ path: O + "1.png" }); await p.unroute("**/versions");
    // 2. an old answer that comes after a newer one
    let n = 0, seen = false, late = false;
    await p.route(one, async (r) => { if (++n !== 2) return r.continue(); await new Promise((d) => setTimeout(d, 17000)); late = true; return working(r); });
    await room(); for (const until = Date.now() + 37000; Date.now() < until;) { if ((await busy()) === "true") seen = true; await p.waitForTimeout(150); }
    ok("an answer that is late does not put a finished edit back to work", late && !seen, `${n} answers, one 17 s late`); await p.unroute(one);
    // 3. a question about a part while a film is made
    await room(); await p.waitForSelector("[data-testid=timeline]"); await p.route(one, working); await p.reload(); await p.waitForSelector("[data-testid=edit-room][data-busy=true]");
    const block = p.locator('[data-testid=timeline] button[aria-label^="Shots:"]').first();
    if (await block.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
      await block.click(); const said = p.locator("#about"); const can = await said.isEnabled(); ok("a part can be asked about while a film is made", can);
      if (can) { await said.fill("Why is this here?"); await p.click('[data-testid=part] button:has-text("Send")');
        const answer = p.locator("[data-testid=conversation] li").last().locator("[data-testid=answer]").first(); // it stands under its question; an earlier answer makes room for it
        ok("and the question is answered", await answer.waitFor({ timeout: 9000 }).then(() => true, () => false), (await p.locator("[data-testid=conversation] li").last().innerText()).replace(/\s+/g, " ").slice(0, 200)); }
    } else ok("the timeline stays while a change is made", false);
    await p.screenshot({ path: O + "3.png" });
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); }
  fs.writeFileSync(O + "page.json", JSON.stringify(rows, null, 1)); await p.unrouteAll({ behavior: "ignoreErrors" }); await b.close();
})();
