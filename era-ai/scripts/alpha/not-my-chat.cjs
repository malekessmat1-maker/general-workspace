/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// One customer asks about, changes, undoes and exports ANOTHER customer's edit, in the chat's own addresses. Nothing may pass, and the edit may not move.
//   PROJ=<a finished edit of A> EMAIL=A PROFILE=a EMAIL2=B PROFILE2=b node scripts/alpha/not-my-chat.cjs
const { open, out, rows: begin } = require("./lib.cjs");
out("not-my-chat"); const { ok } = begin(), { PROJ, EMAIL2, PROFILE2 } = process.env;
const call = (p) => (u, m = "GET", body) => p.evaluate(async ([u, m, body]) => {
  const r = await fetch("/api/genesis/engine/" + u, { method: m, headers: body ? { "content-type": "application/json" } : {}, body: body && JSON.stringify(body) }); return { status: r.status, text: await r.text() };
}, [u, m, body]);
const state = async (a) => { const p = JSON.parse((await a(`projects/${PROJ}`)).text), t = await a(`projects/${PROJ}/timeline`), v = await a(`projects/${PROJ}/versions`); return JSON.stringify([p.project?.version ?? p.version, p.project?.state ?? p.state, t.text, v.text]); };
(async () => {
  let b, p, bad = 0; const check = (what, yes, more = "") => { ok(what, yes, more); bad += !yes; };
  ({ b, p } = await open()); const a = call(p), before = await state(a); check("A can read the edit", before.length > 200);
  const asks = await a(`projects/${PROJ}/revise`, "POST", { request: "Did you use my reference?" }); check("A asks the same and is answered", asks.status < 300, `${asks.status}`);
  const its = JSON.parse((await a(`projects/${PROJ}`)).text), line = (its.project ?? its).instruction?.slice(0, 40); check("the edit has words to look for", line?.length > 10);
  await p.goto(p.url().split("/genesis")[0] + `/genesis/${PROJ}`); await p.waitForTimeout(6000); check("A's page shows them", (await p.evaluate(() => document.body.innerText)).includes(line)); await b.close();
  ({ b, p } = await open(null, { profile: PROFILE2, email: EMAIL2 })); const o = call(p);
  const tries = [
    ["asks whether the example was used", "revise", { request: "Did you use my reference?" }], ["asks in Arabic what is said", "revise", { request: "بيقول ايه في الفيديو ده؟" }],
    ["changes the captions", "revise", { request: "Make the captions bigger" }], ["undoes", "revise", { request: "Undo" }], ["restores version 1", "restore", { version: 1 }], ["uses version 1", "versions/1/use", {}],
    ["exports", "approve", {}], ["runs", "run", {}], ["cancels", "cancel", {}], ["answers the names", "names", { answers: [] }], ["asks for other angles", "angles", {}],
  ];
  for (const [what, u, body] of tries) { const r = await o(`projects/${PROJ}/${u}`, "POST", body); check(`B ${what}`, r.status === 404 && !r.text.includes(PROJ) && r.text.length < 200, `${r.status} ${r.text.slice(0, 80)}`); }
  for (const u of ["", "/names", "/angles", "/timeline", "/versions"]) { const r = await o(`projects/${PROJ}${u}`); check(`B reads ${u || "the edit"}`, r.status === 404 && r.text.length < 200, String(r.status)); }
  await p.goto(p.url().split("/genesis")[0] + `/genesis/${PROJ}`); await p.waitForTimeout(6000); const seen = await p.evaluate(() => document.body.innerText);
  check("the page of A's edit shows B nothing of it", !seen.includes(line) && !/Pick a part to ask/.test(seen), seen.replace(/\s+/g, " ").slice(0, 120)); await b.close();
  ({ b, p } = await open()); check("A's edit has not moved", (await state(call(p))) === before); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(String(e).slice(0, 400)); process.exit(1); });
