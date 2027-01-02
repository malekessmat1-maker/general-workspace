/* eslint-disable @typescript-eslint/no-require-imports -- run by node as it is */
// Two customers start a film at the same moment. The one who waits sees since when, why, and that the page may be closed; so does
// the one whose story takes long. Both close their page and find the work going on. Both films are stopped at the end.
//   RAW, RAW2  two recordings     EMAIL2, PROFILE2  the second account     PROMPT  (use words the editor has not had for RAW yet:
//   it keeps its answers, and then the story is chosen in seconds)
const { open, B, out, rows: begin } = require("./lib.cjs");
const fs = require("node:fs");
const O = out("the-wait-is-told"), { rows, ok } = begin();
const people = [{ raw: process.env.RAW }, { raw: process.env.RAW2, profile: process.env.PROFILE2, email: process.env.EMAIL2 }];

(async () => {
  try {
    for (const a of people) {
      Object.assign(a, await open(null, { profile: a.profile, email: a.email }));
      await a.p.goto(B + "/genesis/new");
      await a.p.waitForSelector("[data-testid=file-input]:not([disabled])", { state: "attached" });
      await a.p.setInputFiles("[data-testid=file-input]", a.raw);
      await a.p.fill("#prompt", process.env.PROMPT || "A calm film about the one thing people should remember");
      await a.p.waitForSelector("[data-testid=uploads] li[data-state=ready]", { timeout: 120_000 });
    }
    for (const a of people) {
      await a.p.locator("main button[type=submit]").last().click();
      await a.p.waitForURL((u) => /genesis\/proj_/.test(u.href), { timeout: 60_000 });
    }
    const [first, second] = people.map((a) => a.p);
    const still = second.getByTestId("still"), waited = second.getByTestId("waited");
    await still.waitFor();
    ok("who waits is told why, how long it can take, and that the page may be closed", /starts by itself.+close this page/.test(await still.innerText()), await still.innerText());
    const a = await waited.innerText(); await second.waitForTimeout(4000); const b = await waited.innerText();
    ok("a clock runs while they wait", a !== b, `${a} to ${b}`);
    await second.screenshot({ path: O + "second.png" });
    const long = first.getByTestId("still");
    await long.waitFor({ timeout: 240_000 });
    ok("who watches the long step is told the same", /longest step.+close this page/.test(await long.innerText()), await long.innerText());
    await first.screenshot({ path: O + "first.png" });

    for (const x of people) { x.url = x.p.url(); await x.p.goto("about:blank"); }
    await second.waitForTimeout(20_000);
    for (const x of people) await x.p.goto(x.url);
    await waited.waitFor(); await first.getByTestId("working").waitFor();
    const seconds = (await waited.innerText()).split(":").reduce((n, k) => n * 60 + Number(k), 0);
    ok("the pages were closed for 20 seconds: both go on, and the clock counted them", seconds >= 60, `${seconds} s of waiting`);
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); }
  for (const x of people) {
    if (!x.p) continue;
    await x.p.getByTestId("working").getByRole("button", { name: "Stop" }).click({ timeout: 5000 }).catch(() => {});
    await x.p.waitForTimeout(3000);
    await x.b.close();
  }
  fs.writeFileSync(O + "result.json", JSON.stringify(rows, null, 1));
  process.exit(rows.every((r) => r.pass) ? 0 : 1);
})();
