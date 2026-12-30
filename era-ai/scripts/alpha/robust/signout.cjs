/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Film links after signing out: in the same browser, and with a copied session (somebody who kept the cookies).
const { open, B, out, rows: begin } = require(process.env.A + "/lib.cjs"); const fs = require("node:fs"); const O = out("signout"), { rows, ok } = begin();
(async () => { const a = await open(null, { profile: "apart-a", email: "alpha1@example.com" }), film = B + `/api/genesis/engine/projects/${process.env.OWNER_PROJECT}/media/preview_v1.mp4`;
  const list = await a.c.cookies(), cookies = list.map((c) => `${c.name}=${c.value}`).join("; "); const old = async () => (await fetch(film, { headers: { cookie: cookies } })).status, was = await old();
  for (const c of list) { try { const j = JSON.parse(Buffer.from(c.value.split(".")[1], "base64url")); console.log("session key lives", (j.exp - j.iat) / 60, "minutes, left", Math.round(j.exp - Date.now() / 1000), "s"); } catch {} }
  await a.p.goto(B + "/settings"); await a.p.waitForTimeout(2500); await a.p.locator('button[aria-label="Account menu"]').click(); await a.p.locator('[role=menuitem]:text-is("Sign out")').click(); await a.p.waitForTimeout(4000);
  ok("after signing out the film link is refused in that browser", (await a.p.request.get(film)).status() === 401);
  const T = Date.now(); let s = await old(); const first = s; while (s === 200 && Date.now() - T < +(process.env.WAIT || 0) * 1000) { await a.p.waitForTimeout(15000); s = await old(); }
  ok("a copied session does not open it either", first === 401, `before ${was}, right after ${first}, ${Math.round((Date.now() - T) / 1000)} s later ${s}`);
  fs.writeFileSync(O + "signout.json", JSON.stringify(rows, null, 1)); await a.b.close(); })();
