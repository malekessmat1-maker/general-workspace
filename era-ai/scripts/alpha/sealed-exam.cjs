/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// The closed examination (docs/alpha/EXAM.md of the engine): every case through the pages, nothing set by hand. What is kept is what a
// customer gets: the downloaded film and the answers on the page.
//   CASES=cases.json EXAMPLE=example.mp4 BUILD="engine site" EMAIL=... PROFILE=... [ONLY=3,4] node sealed-exam.cjs
//   cases.json: [{"no": 1, "clip": "/path.mp4", "ask": "...", "example": true, "then": [{"ask": "..."}, {"change": "..."}, {"last": true}], "films": 2}]
const { open, B, out, media, hash } = require("./lib.cjs");
const fs = require("node:fs");
const { execSync, execFileSync } = require("node:child_process");
const O = out("exam"), only = (process.env.ONLY || "").split(",").filter(Boolean);
const cases = JSON.parse(fs.readFileSync(process.env.CASES)).filter((c) => !only.length || only.includes(String(c.no)));
const DONE = ["reviewing", "completed", "failed", "cancelled"];
const sec = (x) => (typeof x === "number" ? x : x.value / x.rate);

(async () => {
  for (const c of cases) {
    const N = String(c.no).padStart(2, "0"), file = O + N + ".json"; if (fs.existsSync(file)) continue;
    const rec = { no: c.no, build: process.env.BUILD, ask: c.ask, example: !!c.example, began: new Date().toISOString(), said: [], films: [] };
    const { b, p } = await open();
    const api = (u) => p.evaluate(async (u) => { const r = await fetch("/api/genesis/engine/" + u); return r.json().catch(() => null); }, u);
    let P; const state = async (id = P) => { const x = await api("projects/" + id); return (x && x.project) || x || {}; };
    const snap = async (id = P) => { const q = await state(id), e = JSON.parse(fs.readFileSync(media(id) + `v${q.version}.ets.json`)), v = e.tracks.filter((t) => t.kind === "video").flatMap((t) => t.items);
      return { version: q.version, hash: hash(e.tracks), shots: hash(v.map((i) => [i.timeline_start, i.source_in, i.source_out])), sound: hash([e.audio, e.tracks.filter((t) => /audio|voice|music/.test(t.kind))]), length: v.reduce((a, i) => a + sec(i.source_out) - sec(i.source_in), 0), layers: Object.fromEntries(e.tracks.map((t) => [t.id, hash(t.items)])) }; };
    const settle = async (id, v = 0, most = 3600) => { const T = Date.now(); let q; for (;;) { q = await state(id); if (q.version > v && DONE.includes(q.state)) break; if (v && Date.now() - T > 25000 && q.state === "reviewing") break; if (Date.now() - T > most * 1000) { q.state = "too slow"; break; } await p.waitForTimeout(4000); } await p.waitForTimeout(2500); return q; };
    const room = async (id) => { await p.goto(B + "/genesis/" + id); await p.waitForSelector("[data-testid=timeline]", { timeout: 90000 }); await p.waitForTimeout(4000); };
    const say = async (t) => { const box = p.locator("#ask"); await box.fill(t); await box.press("Enter"); await p.waitForTimeout(6000); return (await p.locator("[data-testid=conversation] li").allInnerTexts()).slice(-1)[0] || ""; };
    const take = async (id, name) => { if (name.includes("-")) await settle(id); await p.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Export" && !b.disabled), null, { timeout: 1800000 }); await p.locator('button:text-is("Export")').click(); await p.waitForSelector("[data-testid=download]", { timeout: 1200000 });
      const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-testid=download]")]); const f = `${O}${name}.mp4`; await d.saveAs(f);
      const q = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,duration", "-of", "json", f])).streams, v = q.find((x) => x.codec_type === "video"), a = q.find((x) => x.codec_type === "audio");
      return { file: f, project: id, width: v.width, height: v.height, picture: +v.duration, sound: a && +a.duration, faults: +execSync(`ffmpeg -v error -i '${f}' -f null - 2>&1 | wc -l`).toString() }; };
    try {
      const T = Date.now(), before = new Set(((x) => (x.projects || x).map((q) => q.project_id))(await api("projects")));
      await p.goto(B + "/genesis/new"); await p.waitForTimeout(3000); await p.setInputFiles("main input[type=file] >> nth=0", c.clip); await p.fill("textarea", c.ask);
      const st = p.locator("#style"); if (await st.count()) await st.selectOption("none").catch(() => {});
      if (c.example) { await p.click('button:has-text("Add an example film")').catch(() => {}); await p.waitForTimeout(800); await p.locator("[data-testid=reference] input[type=file]").setInputFiles(process.env.EXAMPLE); await p.waitForTimeout(2500); await p.locator("[data-testid=reference-rights]").check(); await p.waitForTimeout(1500); }
      await p.locator("main button[type=submit]").last().click(); await p.waitForURL((u) => /genesis\/proj_/.test(u.href), { timeout: 420000 }); P = p.url().split("/").pop(); rec.project = P;
      const q = await settle(P); rec.state = q.state; rec.error = q.error; rec.seconds = Math.round((Date.now() - T) / 1000);
      let mine = [P];
      if ((c.films || 1) > 1) { for (let i = 0; i < 90; i++) { mine = ((x) => (x.projects || x).map((q) => q.project_id))(await api("projects")).filter((x) => !before.has(x)); if (mine.length >= c.films) break; await p.waitForTimeout(10000); } for (const m of mine) await settle(m); rec.seconds = Math.round((Date.now() - T) / 1000); }
      rec.made = mine.length;
      await room(P); await p.screenshot({ path: `${O}${N}.page.png`, fullPage: true }); rec.page = (await p.innerText("main")).slice(0, 3000);
      for (const t of c.then || []) {
        const s0 = await snap();
        if (t.ask) { const a = await say(t.ask), s = await snap(); rec.said.push({ asked: t.ask, answer: a, changed: s.hash !== s0.hash || s.version !== s0.version }); }
        if (t.change) { const T1 = Date.now(), a = await say(t.change); await settle(P, s0.version, 1200); const s = await snap(); rec.said.push({ change: t.change, answer: a, seconds: Math.round((Date.now() - T1) / 1000), layers: Object.keys({ ...s0.layers, ...s.layers }).filter((k) => s0.layers[k] !== s.layers[k]), shots_kept: s.shots === s0.shots, sound_kept: s.sound === s0.sound }); }
        if (t.last) { // the last shot is picked and cut out
          const w = p.locator('[data-testid=timeline] button[aria-label^="Shots:"]').last(); await w.click(); await p.waitForTimeout(600); const cut = p.locator('[data-testid=part] button:has-text("Cut it out")'); rec.buttons = await p.locator("[data-testid=part] button").allInnerTexts();
          await cut.first().click(); await settle(P, s0.version, 1200); const s = await snap(); await p.locator('button:has-text("Undo")').first().click(); await p.waitForTimeout(7000); const u = await snap(); await p.locator('button:has-text("Redo")').first().click(); await p.waitForTimeout(7000); const r = await snap();
          rec.said.push({ by_hand: "last part cut out", length: [s0.length, s.length], undo: u.hash === s0.hash, redo: r.hash === s.hash }); }
        await p.screenshot({ path: `${O}${N}.then.png` });
      }
      for (const [k, m] of mine.entries()) { if (k) await room(m); rec.films.push(await take(m, mine.length > 1 ? `${N}-${k + 1}` : N)); }
      // Era may mend its own film after the first "ready": the page beside the file that was downloaded is the one to judge
      await room(P); await p.waitForTimeout(3000);
      rec.page_at_download = (await p.innerText("main")).slice(0, 3000); rec.page_changed = rec.page_at_download !== rec.page; await p.screenshot({ path: `${O}${N}.page_at_download.png`, fullPage: true });
    } catch (e) { rec.error = String(e).slice(0, 500); await p.screenshot({ path: `${O}${N}.err.png` }).catch(() => {}); }
    fs.writeFileSync(file, JSON.stringify(rec, null, 1)); console.log(N, rec.state, rec.seconds + "s", rec.error || "", rec.films.map((f) => `${f.width}x${f.height} ${f.picture}`).join(" | ")); await b.close();
  }
})();
