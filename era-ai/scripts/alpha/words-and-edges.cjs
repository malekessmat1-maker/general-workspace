/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// The timeline by hand: an edge pulled with the mouse, a spoken line picked in its shot and cut out, undo, and an older version brought back.
//   PROJ=... EMAIL=... PROFILE=... node scripts/alpha/words-and-edges.cjs     (makes two small versions of that edit)
const { open, B, out, media, rows: begin, hash } = require("./lib.cjs"); const fs = require("node:fs");
const P = process.env.PROJ, M = media(P), O = out("words-and-edges"), { rows, ok } = begin(), sec = (x) => (typeof x === "number" ? x : x.value / x.rate);
const bare = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, " ").split(/\s+/).filter(Boolean);
(async () => {
  const { b, p } = await open(null, { recordVideo: { dir: O + "video", size: { width: 1360, height: 850 } } });
  const api = (u) => p.evaluate(async (u) => (await fetch("/api/genesis/engine/" + u)).json(), u);
  const snap = async () => {
    const q = (await api("projects/" + P)).project, e = JSON.parse(fs.readFileSync(`${M}v${q.version}.ets.json`)), t = await api(`projects/${P}/timeline`);
    const v = e.tracks.filter((x) => x.kind === "video").flatMap((x) => x.items);
    return { v: q.version, state: q.state, hash: hash(e.tracks), length: v.reduce((a, i) => a + sec(i.source_out) - sec(i.source_in), 0), words: bare((t.layers.find((l) => l.id === "captions")?.items ?? []).map((c) => c.label).join(" ")) };
  };
  const after = async (v) => { for (const until = Date.now() + 900000; Date.now() < until;) { const q = (await api("projects/" + P)).project; if (q.version > v && ["reviewing", "completed", "failed"].includes(q.state)) break; await p.waitForTimeout(2000); } await p.waitForTimeout(6000); return snap(); };
  const shots = p.locator('[data-testid=timeline] button[aria-label^="Shots:"]');
  const longest = async () => { let k = 0, w = 0; for (let i = 0, n = await shots.count(); i < n; i++) { const x = (await shots.nth(i).boundingBox()).width; if (x > w) { w = x; k = i; } } return k; };
  const steady = async () => { await p.waitForSelector("[data-testid=edit-room][data-busy=false]"); await p.waitForSelector("[data-testid=timeline]"); await p.waitForTimeout(1500); };
  try {
    await p.goto(B + "/genesis/" + P); await steady(); ok("the row of sound is drawn", await p.waitForSelector("[data-testid=waveform]", { timeout: 30000 }).then(() => true, () => false));
    const s0 = await snap();
    // an edge, pulled with the mouse
    await shots.nth(await longest()).click(); const edge = p.locator("[data-testid=edge-end]"); await edge.scrollIntoViewIfNeeded(); const at = await edge.boundingBox(), y = at.y + at.height / 2, row = await p.locator("[data-testid=timeline]").boundingBox();
    const px = (2 / s0.length) * (row.width - 110); await p.mouse.move(at.x + at.width / 2, y); await p.mouse.down(); await p.mouse.move(at.x - px / 2, y, { steps: 6 }); await p.mouse.move(at.x + at.width / 2 - px, y, { steps: 6 }); await p.mouse.up();
    const trim = p.locator('[data-testid=part] button:has-text("Trim to")'); ok("pulling an edge offers the trim", await trim.waitFor({ timeout: 4000 }).then(() => true, () => false), await trim.innerText().catch(() => "")); await p.screenshot({ path: O + "1-edge.png" });
    let t = Date.now(); await trim.click(); const s1 = await after(s0.v), off = s0.length - s1.length;
    ok("the shot is shorter by about what was pulled", s1.v === s0.v + 1 && off > 0.8 && off < 3.2, `${s0.length.toFixed(2)} to ${s1.length.toFixed(2)} s, ${Math.round((Date.now() - t) / 1000)} s of waiting`);
    ok("only words at that edge are gone", s0.words.length - s1.words.length <= 9 && s0.words.length >= s1.words.length, `${s0.words.length} to ${s1.words.length} words`);
    // a line of what is said, cut out
    await steady(); await shots.nth(await longest()).click(); const said = p.locator("[data-testid=said-in-shot] button"), n = await said.count(); ok("the shot shows what is said in it", n > 1, `${n} lines`);
    const line = said.nth(Math.floor(n / 2)), text = (await line.innerText()).trim(); await line.click(); await p.screenshot({ path: O + "2-line.png" });
    t = Date.now(); await p.click('[data-testid=part] button:has-text("Cut these words out")'); const s2 = await after(s1.v); const cut = bare(text);
    // the words before and after the cut stay, in their order: taking the line out of the old text gives the new text
    let where = -1; for (let i = 0; i + cut.length <= s1.words.length; i++) if (cut.every((w, k) => s1.words[i + k] === w) && [...s1.words.slice(0, i), ...s1.words.slice(i + cut.length)].join(" ") === s2.words.join(" ")) where = i;
    const lost = []; { const left = [...s2.words]; for (const w of s1.words) { const k = left.indexOf(w); if (k < 0) lost.push(w); else left.splice(k, 1); } }
    ok("exactly the picked words are cut", s2.v === s1.v + 1 && where >= 0, `"${text}": ${Math.round((Date.now() - t) / 1000)} s; gone: ${lost.join(" ")}; ${(await p.locator("[data-testid=conversation] li").last().innerText()).replace(/\s+/g, " ").slice(0, 200)}`);
    // back, and an older version
    await steady(); await p.locator('button:has-text("Undo")').first().click(); await p.waitForTimeout(7000); ok("undo brings the words back", (await snap()).hash === s1.hash);
    await steady(); await p.locator("[data-testid=versions] summary").click(); await p.locator("[data-testid=versions] li").last().locator('button:has-text("Watch")').click();
    await p.click('button:has-text("Go back to this one")'); await p.waitForTimeout(8000); await steady(); const s3 = await snap(); ok("an older version comes back whole", s3.hash === (await (async () => hash(JSON.parse(fs.readFileSync(`${M}v1.ets.json`)).tracks))()), `v${s3.v}`);
    await p.reload(); await steady(); ok("and stays after a refresh", (await snap()).hash === s3.hash); await p.screenshot({ path: O + "3-back.png" });
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); await p.screenshot({ path: O + "error.png" }).catch(() => {}); }
  finally { fs.writeFileSync(O + "result.json", JSON.stringify({ project: P, rows }, null, 1)); await b.close(); }
})();
