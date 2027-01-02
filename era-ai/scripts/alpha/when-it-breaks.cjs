/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// What a customer sees when something breaks, in the pages: a connection that goes in the middle of an upload, an engine that dies while a
// first edit is made (and starts cold), one that dies during a change, and a change that is stopped. The last good edit must always be there.
//   RAW=talk.mp4 EMAIL=... PROFILE=... node when-it-breaks.cjs      (it restarts the engine of the private stack twice)
const { open, B, out, media, rows: begin, hash } = require("./lib.cjs");
const fs = require("node:fs"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const O = out("breaks"), { rows, ok } = begin(), DONE = ["reviewing", "completed", "failed", "cancelled"];
const restart = () => execFileSync(process.execPath, [path.join(__dirname, "../private-stack.mjs"), "restart-engine"], { stdio: "ignore" });

(async () => {
  const { b, p } = await open();
  const api = (u, m = "GET") => p.evaluate(async ([u, m]) => { try { const r = await fetch("/api/genesis/engine/" + u, m === "GET" ? {} : { method: m, headers: { "content-type": "application/json" }, body: "{}" }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; } catch { return {}; } }, [u, m]);
  let P; const state = async () => { const x = await api("projects/" + P); return x.project || x; };
  const until = async (is, most) => { const T = Date.now(); for (;;) { const q = await state(); if (is(q)) return q; if (Date.now() - T > most * 1000) return { ...q, late: true }; await p.waitForTimeout(3000); } };
  const film = (v) => hash(fs.readFileSync(media(P) + `preview_v${v}.mp4`));
  const say = async (t) => { const box = p.locator("#ask"); await box.fill(t); await box.press("Enter"); };
  const shot = (n) => p.screenshot({ path: O + n + ".png" });
  try {
    // 1. the connection goes while the recording is sent
    await p.goto(B + "/genesis/new"); await p.waitForTimeout(3000);
    let sent = 0; await p.route("**/uploads/pieces/**", (r) => (r.request().method() === "PUT" && ++sent <= 2 ? r.abort("connectionreset") : r.continue()));
    await p.setInputFiles("main input[type=file] >> nth=0", process.env.RAW); await p.fill("textarea", "Make a 15-second vertical clip with clean captions.");
    await p.waitForFunction(() => /ready|\d+:\d\d/i.test(document.querySelector("[data-testid=uploads], main")?.innerText || ""), null, { timeout: 90000 }).catch(() => {});
    for (let i = 0; i < 30 && sent < 3; i++) await p.waitForTimeout(1000);
    await p.waitForTimeout(4000); await p.unroute("**/uploads/pieces/**");
    ok("a connection that breaks off is taken up again by itself", sent >= 3, `${sent} pieces were sent, the first two were lost`); await shot("1-upload");
    await p.locator("main button[type=submit]").last().click(); await p.waitForURL((u) => /genesis\/proj_/.test(u.href), { timeout: 120000 }); P = p.url().split("/").pop();

    // 2. the engine dies in the middle of a first edit
    await p.waitForTimeout(60000); const before = await state(); restart(); const T = Date.now();
    await p.reload(); await p.waitForTimeout(3000); const text = (await p.innerText("body")).replace(/\s+/g, " "); await shot("2-died");
    ok("while it is away the page says so or goes on, and shows no raw error", !/undefined|TypeError|Traceback|ECONN|500 /.test(text), text.slice(0, 160));
    const q = await until((x) => DONE.includes(x.state), 2400);
    ok("the edit is finished after the restart", q.state === "reviewing", `was ${before.state}, now ${q.state} ${q.error || ""} after ${Math.round((Date.now() - T) / 1000)} s`);
    const v1 = film(1);

    // 3. the engine dies during a change
    await p.goto(B + "/genesis/" + P); await p.waitForSelector("[data-testid=timeline]", { timeout: 90000 }); await p.waitForTimeout(3000);
    await say("Larger gold captions only. Keep every cut."); await p.waitForTimeout(12000); restart(); await p.waitForTimeout(4000);
    ok("the last good film is still there", film(1) === v1 && (await api(`projects/${P}`)).status !== 404); await shot("3-died-again");
    const r = await until((x) => x.state === "reviewing" && x.version > 1, 900);
    ok("the change is made after the restart, or can be asked for again", r.state === "reviewing", `version ${r.version}${r.version > 1 ? "" : ": not made by itself"}`);

    // 4. a change is stopped
    const v = r.version, was = film(v), timeline = hash(fs.readFileSync(media(P) + `v${v}.ets.json`));
    await p.reload(); await p.waitForSelector("[data-testid=timeline]", { timeout: 90000 }); await p.waitForTimeout(3000);
    await say("Make the captions white and smaller."); await p.waitForTimeout(6000);
    const stop = p.locator('button:text-is("Stop")').first(); const shown = await stop.isVisible().catch(() => false); if (shown) await stop.click();
    const s = await until((x) => ["reviewing", "completed", "failed", "cancelled"].includes(x.state), 300); await p.waitForTimeout(4000); await shot("4-stopped");
    ok("a change can be stopped on the page", shown);
    ok("after the stop the last good edit is as it was", s.state === "reviewing" && s.version === v && film(v) === was && hash(fs.readFileSync(media(P) + `v${v}.ets.json`)) === timeline, `${s.state}, version ${s.version}`);
    await p.locator('button:text-is("Export")').click(); ok("and it can still be exported", await p.waitForSelector("[data-testid=download]", { timeout: 1200000 }).then(() => true, () => false)); await shot("5-export");
  } catch (e) { ok("the run went through", false, String(e).slice(0, 300)); await shot("error").catch(() => {}); }
  fs.writeFileSync(O + "breaks.json", JSON.stringify({ project: P, rows }, null, 1)); await b.close();
})();
