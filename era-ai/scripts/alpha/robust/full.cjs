/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// A full disk, inside a small space of its own: the engine's folder lies on a RAM disk whose size this test changes. FILE=talk.mp4 EMAIL=.. PROFILE=.. SPACE=/mount
const { open, B, out, rows: begin, hash } = require(process.env.A + "/lib.cjs"); const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const O = out("full"), { rows, ok } = begin(), S = process.env.SPACE, size = (m) => execFileSync("mount", ["-o", `remount,size=${m}m`, S]), used = () => { const s = fs.statfsSync(S); return Math.ceil((s.blocks - s.bfree) * s.bsize / 2 ** 20); };
(async () => { const { b, p } = await open(), api = (u, m = "GET", body) => p.evaluate(async ([u, m, body]) => { const r = await fetch("/api/genesis/engine/" + u, m === "GET" ? {} : { method: m, headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) }); return { s: r.status, j: await r.json().catch(() => null) }; }, [u, m, body]);
  const body = async () => (await p.innerText("main")).replace(/\s+/g, " "), shot = (n) => p.screenshot({ path: O + n + ".png" }), rough = /undefined|TypeError|Traceback|ENOSPC|Errno|No space left|\b50\d\b/;
  let P; const state = async () => { const x = (await api("projects/" + P)).j; return x?.project || x || {}; }, until = async (is, most) => { const T = Date.now(); for (;;) { const q = await state(); if (is(q)) return q; if (Date.now() - T > most * 1000) return { ...q, late: true }; await p.waitForTimeout(3000); } };
  const DONE = ["reviewing", "completed", "failed", "cancelled"], FILM = `projects/`;
  const film = async (v) => { const r = await p.request.get(B + `/api/genesis/engine/projects/${P}/media/preview_v${v}.mp4`); return r.status() === 200 ? hash(await r.body()) : r.status(); };
  try {
    // 1. already full: a recording is refused with words, nothing is kept of it
    size(used() + 60); await p.goto(B + "/genesis/new"); await p.waitForTimeout(3000); await p.setInputFiles("main input[type=file] >> nth=0", process.env.FILE); await p.waitForTimeout(6000); let t = await body(); await shot("1-refused");
    ok("a recording is refused before it is sent, in plain words", /full|room|space|later/i.test(t) && !rough.test(t), t.slice(0, 420));
    // 2. room again: the film is begun, then the disk fills in the middle
    size(4096); await p.goto(B + "/genesis/new"); await p.waitForTimeout(2500); await p.setInputFiles("main input[type=file] >> nth=0", process.env.FILE); await p.fill("textarea", "Make a 15-second vertical clip with clean captions."); await p.waitForTimeout(6000);
    await p.locator("main button[type=submit]").last().click(); await p.waitForURL((u) => /genesis\/proj_/.test(u.href), { timeout: 120000 }); P = p.url().split("/").pop();
    await p.waitForTimeout(25000); const tight = setInterval(() => { try { if (fs.existsSync(S + "/.last-room")) size(used() + 1); } catch {} }, 700); let q = await until((x) => DONE.includes(x.state), 900); clearInterval(tight); await p.waitForTimeout(4000); t = await body(); await shot("2-full-in-the-middle");
    ok("when the disk fills in the middle the film stops and says why", q.state === "failed" && /full|room|space/i.test(t) && !rough.test(t), `${q.state}: ${q.error || ""} | ${t.slice(0, 300)}`);
    size(4096); const again = p.locator('button:has-text("Try again")').first(); if (await again.isVisible().catch(() => false)) await again.click(); else await api(`projects/${P}/run`, "POST"); await p.waitForTimeout(3000);
    q = await until((x) => DONE.includes(x.state), 2400); ok("with room again the same project is finished", q.state === "reviewing", `${q.state} ${q.error || ""}`); const v1 = await film(1);
    // 3. full during a change
    await p.reload(); await p.waitForSelector("[data-testid=timeline]", { timeout: 90000 }); await p.waitForTimeout(2500); size(used() + 1); await p.locator("#ask").fill("Larger gold captions only. Keep every cut."); await p.locator("#ask").press("Enter"); await p.waitForTimeout(15000);
    q = await until((x) => x.state === "reviewing" || x.state === "failed", 600); await p.waitForTimeout(3000); t = await body(); await shot("3-change-full"); ok("a change on a full disk leaves the last good film as it was", q.state === "reviewing" && (await film(1)) === v1, `${q.state}, version ${q.version}`); ok("and the page says why", /full|room|space/i.test(t) && !rough.test(t), t.slice(-500));
    size(4096); const v = q.version; await p.locator("#ask").fill("Larger gold captions only. Keep every cut."); await p.locator("#ask").press("Enter"); await p.waitForTimeout(5000); q = await until((x) => x.state === "reviewing" && x.version > v, 600); ok("with room again the same change is made", q.version > v && !q.late, `version ${q.version}`);
    // 4. full during the export
    await p.reload(); await p.waitForSelector("[data-testid=timeline]", { timeout: 90000 }); await p.waitForTimeout(2500); size(used() + 1); await p.locator('button:text-is("Export")').click(); await p.waitForTimeout(30000); t = await body(); await shot("4-export-full"); const no = await p.locator("[data-testid=download]").isVisible().catch(() => false);
    ok("an export on a full disk gives no half file and says why", !no && /full|room|space/i.test(t) && !rough.test(t), t.slice(-400)); size(4096);
    await p.reload(); await p.waitForTimeout(4000); const ex = p.locator('button:text-is("Export"), button:has-text("Try again")').first(); await ex.click().catch(() => {}); ok("with room again it can be exported", await p.waitForSelector("[data-testid=download]", { timeout: 900000 }).then(() => true, () => false)); await shot("5-export");
  } catch (e) { ok("the run went through", false, String(e.stack).slice(0, 400)); await shot("error").catch(() => {}); }
  size(4096); fs.writeFileSync(O + "full.json", JSON.stringify({ project: P, rows }, null, 1)); await b.close(); })();
