/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Several films asked for in one sentence: from one to the others, a change in the second, its export; the others stay as they were.
//   PROJ=proj_... (the first of them) EMAIL=... PROFILE=... node scripts/alpha/three-films.cjs
const { open, B, out, media, rows: begin, hash } = require("./lib.cjs"); const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const O = out("three-films"), { rows, ok } = begin(), P = process.env.PROJ, SECOND = P + "-film2", THIRD = P + "-film3";
const now = (id) => { const M = media(id), v = fs.readdirSync(M).filter((f) => /^v\d+\.ets\.json$/.test(f)).length; const t = JSON.parse(fs.readFileSync(M + `v${v}.ets.json`)); return { v, all: hash(t.tracks), shots: hash(t.tracks.filter((x) => x.kind === "video")) }; };
(async () => {
  const { b, p } = await open(null, { recordVideo: { dir: O + "video", size: { width: 1360, height: 850 } } });
  try {
    await p.goto(B + "/genesis"); await p.waitForSelector("[data-testid=projects]"); await p.waitForTimeout(1500);
    const names = (await p.locator("[data-testid=projects] li").allInnerTexts()).filter((t) => /film \d/.test(t)); ok("the list says which film is which", names.length >= 3, names.length); await p.screenshot({ path: O + "1-list.png" });
    await p.goto(B + "/genesis/" + P); const nav = p.locator("[data-testid=films] a"); await nav.nth(2).waitFor({ timeout: 20000 }); ok("the first film links to the others", (await nav.count()) === 3, (await nav.allInnerTexts()).join(", ")); await p.screenshot({ path: O + "2-first.png" });
    const was = [P, SECOND, THIRD].map(now);
    await nav.nth(1).click(); await p.waitForURL((u) => u.href.endsWith(SECOND)); await p.waitForSelector("[data-testid=timeline]", { timeout: 60000 }); await p.waitForTimeout(3000);
    const t = Date.now(); await p.locator("#ask").fill(process.env.SAY || "Make the captions gold"); await p.locator("#ask").press("Enter");
    for (let i = 0; i < 100 && now(SECOND).v <= was[1].v; i++) await p.waitForTimeout(2000);
    await p.waitForSelector('button:text-is("Export"):not([disabled])', { timeout: 240000 }); // offered again when the change is drawn and checked
    const is = [P, SECOND, THIRD].map(now); ok("the second is changed, its shots stay", is[1].v === was[1].v + 1 && is[1].all !== was[1].all && is[1].shots === was[1].shots, Math.round((Date.now() - t) / 1000) + " s"); ok("the others stay as they were", is[0].all === was[0].all && is[2].all === was[2].all);
    await p.waitForTimeout(3000); await p.locator('button:text-is("Export")').click(); await p.waitForSelector("[data-testid=download]", { timeout: 400000 });
    const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-testid=download]")]); await d.saveAs(O + "film2.mp4"); await p.screenshot({ path: O + "3-export.png" });
    const s = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,duration,width,height", "-of", "json", O + "film2.mp4"])).streams; const bad = execFileSync("ffmpeg", ["-v", "error", "-i", O + "film2.mp4", "-f", "null", "-"], { encoding: "utf8" });
    ok("the second is exported and decodes", s.length === 2 && !bad.trim(), s.map((x) => `${x.codec_type} ${x.duration}`).join(", "));
    // each film has a footage file of its own, so its times say nothing about the recording: what is said in it does
    const said = []; for (const id of [P, SECOND, THIRD]) { await p.goto(B + "/genesis/" + id); await p.locator("#ask").fill("What do they say?"); await p.locator("#ask").press("Enter"); await p.waitForTimeout(5000); said.push([...((await p.locator("[data-testid=conversation] li").allInnerTexts()).pop() || "").matchAll(/"([^"]+)"/g)].map((m) => m[1])); }
    ok("no sentence stands in two of them", said.every((x) => x.length > 1) && new Set(said.flat()).size === said.flat().length, said.map((x) => x.length).join(", ") + " sentences");
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); await p.screenshot({ path: O + "error.png" }).catch(() => {}); }
  finally { fs.writeFileSync(O + "result.json", JSON.stringify(rows, null, 1)); await b.close(); }
})();
