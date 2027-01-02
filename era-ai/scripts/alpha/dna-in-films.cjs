/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Era DNA through the pages, in finished films. Each STEP opens a browser of its own, the later ones one that was never signed in before.
//   STEP=test   RAW=mine.mp4        the style test on the customer's own footage; the style is named "Lasting"
//   STEP=film   RAW= NAME= PROMPT= [STYLE=auto|none|Lasting]     starts an edit as a customer would, prints its id
//   STEP=change what a style says is set by hand, and taken back
//   STEP=end    reset, then deletion; finished edits stay
//   EMAIL=... PROFILE=... node scripts/alpha/dna-in-films.cjs
const { open, B, out, rows: begin } = require("./lib.cjs"); const fs = require("node:fs");
const O = out("dna"), { rows, ok } = begin(), S = process.env.STEP, keep = O + "style.json";
const id = fs.existsSync(keep) ? JSON.parse(fs.readFileSync(keep)).id : null;
(async () => {
  const { b, p } = await open(null, S === "test" ? {} : { profile: "dna-" + Date.now() });
  const api = (u) => p.evaluate(async (u) => { const r = await fetch("/api/genesis/engine/" + u); return { status: r.status, data: await r.json().catch(() => null) }; }, u);
  const says = async (i = id) => ((await api("styles/" + i)).data?.lines ?? []).filter((l) => l.says && l.says !== "No strong preference").map((l) => l.says);
  const shot = (n) => p.screenshot({ path: `${O}${n}.png`, fullPage: true });
  try {
    if (S === "test") {
      await p.goto(B + "/genesis/style"); await p.waitForSelector("#style-name"); await p.waitForTimeout(1500);
      await p.setInputFiles("main input[type=file] >> nth=0", process.env.RAW); await p.fill("#style-name", "Lasting"); await p.locator("[data-testid=consent]").check();
      const t = Date.now(); await p.locator('button:has-text("Start the test")').click({ timeout: 120000 }); await p.waitForURL(/genesis\/style\/./, { timeout: 120000 }); const it = p.url().split("/").pop().split("?")[0];
      fs.writeFileSync(keep, JSON.stringify({ id: it })); let n = 0, first = null;
      while (Date.now() - t < 420000 && !(await p.locator("[data-testid=style-result]").count())) {
        const one = p.locator('[data-testid=style-test] button:has-text("This one")').first(); // always the left one: the sides are mixed, so this is a taste of its own
        if (await one.isEnabled({ timeout: 500 }).catch(() => false)) { if (!n) { first = Math.round((Date.now() - t) / 1000); await shot("1-pair"); } await one.click().catch(() => {}); n++; } await p.waitForTimeout(900);
      }
      await shot("2-result"); const s = await says(it); fs.writeFileSync(keep, JSON.stringify({ id: it, says: s }));
      ok("the test on own footage ends in a style", (await p.locator("[data-testid=style-result]").count()) === 1 && s.length > 2, `${n} answers, first pair after ${first} s, ${Math.round((Date.now() - t) / 1000)} s: ${s.join("; ")}`);
    } else if (S === "film") {
      await p.goto(B + "/genesis/new"); await p.waitForSelector("#style", { timeout: 20000 }).catch(() => {}); const N = process.env.NAME;
      if (id) ok("a browser never used before knows the style", (await p.locator('#style option:has-text("Lasting")').count()) === 1, (await p.locator("[data-testid=starts-from]").allInnerTexts()).join(""));
      if (process.env.STYLE) await p.locator("#style").selectOption(["auto", "none"].includes(process.env.STYLE) ? process.env.STYLE : { label: process.env.STYLE });
      await p.setInputFiles("[data-testid=file-input]", process.env.RAW); await p.fill("#prompt", process.env.PROMPT); await p.waitForSelector("[data-testid=uploads] li[data-state=ready]", { timeout: 120000 }); await shot(N);
      await p.locator("main button[type=submit]").last().click(); await p.waitForURL((u) => /genesis\/proj_/.test(u.href), { timeout: 100000 }); const P = p.url().split("/").pop(); fs.writeFileSync(O + N, P); ok("started", true, P);
    } else if (S === "change") {
      const was = await says(); await p.goto(B + "/genesis/style/" + id); await p.waitForSelector("[data-testid=style-result]"); const line = p.locator("[data-testid=taste] li").first(), range = line.locator("input[type=range]");
      ok("a line of the style can be set", (await range.count()) + (await line.locator("button").count()) > 0, (await line.innerText()).replace(/\s+/g, " ")); await shot("3-before");
      if (await range.count()) { const v = Number(await range.inputValue()); await range.focus(); await p.keyboard.press(v > 0 ? "Home" : "End"); } else await line.locator("button").first().click();
      await p.waitForTimeout(3000); const now = await says(); ok("setting it by hand changes the style", now.join() !== was.join(), `${was[0]} is now ${now[0]}`);
      const back = p.locator('button:has-text("Take back the last change")'); ok("it can be taken back", (await back.count()) > 0); if (await back.count()) { await back.click(); await p.waitForTimeout(3000); ok("and says what it said", (await says()).join() === was.join(), (await says()).join("; ")); }
      await shot("4-after");
    } else if (S === "end") {
      const edits = (await api("projects")).data.length; await p.goto(B + "/genesis/style/" + id); await p.waitForSelector("[data-testid=style-result]"); await shot("5-end");
      const again = p.locator('button:text-is("Start over")'); ok("the page offers to start again", (await again.count()) > 0, await again.innerText().catch(() => "")); await again.click(); await p.waitForTimeout(700); await p.click('button:has-text("Forget all answers")');
      await p.waitForTimeout(3000); ok("after that it says nothing", (await says()).length === 0, (await says()).join());
      await p.goto(B + "/genesis/style/" + id); await p.waitForTimeout(4000); await shot("6-reset"); const del = p.locator('button:text-is("Delete")'); ok("the page offers to delete it", (await del.count()) > 0); if (await del.count()) { await del.click(); await p.waitForTimeout(500); await p.click('button:has-text("Delete this style")'); await p.waitForTimeout(3000); }
      ok("a deleted style is gone", (await api("styles/" + id)).status === 404 && !JSON.stringify((await api("styles")).data).includes(id)); await p.goto(B + "/genesis/new"); await p.waitForTimeout(3000); ok("and a new edit does not offer it", (await p.locator('option:has-text("Lasting")').count()) === 0);
      ok("the finished edits stay", (await api("projects")).data.length === edits, String(edits));
    }
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); await shot("error").catch(() => {}); }
  finally { fs.writeFileSync(`${O}${S}-${process.env.NAME ?? ""}.json`, JSON.stringify(rows, null, 1)); await b.close(); }
})();
