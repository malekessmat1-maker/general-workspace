/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Deleting and bringing back, through the website: one film (bin, back, for good), then a whole account typed away in Settings.
//   EMAIL=... PROFILE=... FILM=proj_..
const { open, B, out, rows: begin, hash } = require(process.env.A + "/lib.cjs"); const fs = require("node:fs"), path = require("node:path"); const { execFileSync } = require("node:child_process");
const O = out("gone"), { rows, ok } = begin(), ROOT = process.env.ERA_STACK_HOME + "/genesis", PID = process.env.FILM, KEEP = process.env.KEEP;
const found = (w) => { try { return execFileSync("grep", ["-rl", "--exclude=audit*", w, ROOT]).toString().trim().split("\n").concat(execFileSync("find", [ROOT, "-name", `*${w}*`]).toString().trim().split("\n")).filter(Boolean); } catch { return execFileSync("find", [ROOT, "-name", `*${w}*`]).toString().trim().split("\n").filter(Boolean); } };
(async () => { const { b, p } = await open(), api = async (m, u) => { const r = await p.request.fetch(B + "/api/genesis/engine/" + u, { method: m, headers: { origin: B } }); const d = await r.body(); return { s: r.status(), d, t: d.toString().slice(0, 300) }; };
  try {
    const film = `projects/${PID}/media/preview_v1.mp4`, v = await api("GET", film), was = hash(v.d); ok("the film is there", v.s === 200);
    const owner = fs.readdirSync(ROOT + "/projects/owners").find((o) => fs.existsSync(`${ROOT}/projects/owners/${o}/projects/${PID}`));
    const d = await api("DELETE", "projects/" + PID); const g = await api("GET", film), bin = await api("GET", "projects?deleted=true"), list = await api("GET", "projects");
    ok("put in the bin: its link and the list no longer show it, the bin does", d.s < 300 && g.s === 404 && !list.d.includes(PID) && bin.d.includes(PID), `${d.s} ${g.s}`);
    const r = await api("POST", `projects/${PID}/restore`), again = await api("GET", film); ok("brought back: the same film, bit for bit", r.s < 300 && again.s === 200 && hash(again.d) === was, `${r.s} ${again.s}`);
    await api("DELETE", "projects/" + PID); const q = await api("DELETE", `projects/${PID}?purge=true`); const left = found(PID).filter((f) => !/deletions\.jsonl/.test(f)); const back = await api("POST", `projects/${PID}/restore`);
    ok("deleted for good: nothing of it is left on the disk and it cannot be brought back", q.s < 300 && !left.length && back.s === 404, `${q.s} ${q.t} left: ${left.slice(0, 5)}`);
    fs.appendFileSync(O + "log.txt", JSON.stringify({ owner, q: q.t }) + "\n");
    await p.goto(B + "/settings?tab=security"); await p.waitForTimeout(2500); await p.locator('button:has-text("Delete my account"), button:has-text("Delete account")').first().click(); await p.waitForTimeout(500);
    await p.locator("form input:not([type=password])").last().fill("delete my account"); await p.screenshot({ path: O + "account.png" }); await p.keyboard.press("Enter"); await p.waitForURL(/login\?gone=1/, { timeout: 60000 }); await p.screenshot({ path: O + "gone.png" });
    await p.waitForTimeout(3000); const names = execFileSync("find", [ROOT, "-name", `*${owner}*`]).toString().trim().split("\n").filter(Boolean); let bytes = 0; for (const n of names) bytes += +execFileSync("du", ["-sb", n]).toString().split("\t")[0];
    const inside = names.flatMap((n) => execFileSync("find", [n, "-type", "f"]).toString().trim().split("\n").filter(Boolean));
    ok("the account typed away: nothing the customer sent or made is left at the engine", !inside.length, `${names.length} names, ${bytes} bytes: ${inside.slice(0, 5)}`);
    await p.goto(B + "/login"); await p.fill("input[name=email]", process.env.EMAIL); await p.fill("input[name=password]", process.env.ALPHA_PASSWORD); await p.click('main button:has-text("Log in")'); await p.waitForTimeout(4000); ok("the old password no longer opens anything", p.url().includes("/login"), p.url());
    if (KEEP) { const others = fs.readdirSync(ROOT + "/projects/owners").filter((o) => o !== owner).length; ok("the other customers are still there", others >= +KEEP, `${others}`); }
  } catch (e) { ok("the run went through", false, String(e.stack).slice(0, 400)); await p.screenshot({ path: O + "error.png" }).catch(() => {}); }
  fs.writeFileSync(O + "gone.json", JSON.stringify(rows, null, 1)); await b.close(); })();
