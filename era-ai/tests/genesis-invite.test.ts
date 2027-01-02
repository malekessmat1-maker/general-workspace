import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveMode, genesisConfig, INVITED_MOST, invitedPeople } from "../src/lib/genesis/config.ts";
import { genesisFor } from "../src/lib/genesis/manage.ts";
import { startShadowEdit } from "../src/lib/genesis/shadow.ts";

const env = {
  GENESIS_API_URL: "https://g.example",
  GENESIS_SERVICE_KEY: "k",
  GENESIS_MODE: "invite",
  GENESIS_RELEASE_GATES: "invite",
  GENESIS_INVITED: "One@Example.test, two@example.test\nacct_3",
};
const opens = (who: { id: string; email?: string; isAdmin?: boolean }, e: Record<string, string | undefined> = env) =>
  genesisFor({ isAdmin: false, ...who }, genesisConfig(e)) !== null;

test("only the invited and admins open the editor", () => {
  assert.ok(opens({ id: "acct_other", email: "one@example.test" }));
  assert.ok(opens({ id: "acct_other", email: "TWO@example.test " }));
  assert.ok(opens({ id: "acct_3", email: "other@example.test" }));
  assert.ok(opens({ id: "acct_other", email: "boss@example.test", isAdmin: true }));
  assert.ok(!opens({ id: "acct_other", email: "stranger@example.test" }));
  assert.ok(!opens({ id: "acct_other", email: "ne@example.test" })); // a part of an address is not the address
  assert.ok(!opens({ id: "acct_other", email: "" }));
  assert.ok(!opens({ id: "acct_other" }));
});

test("the door needs its own approval, and that approval does not open it to everybody", () => {
  assert.equal(effectiveMode("invite", undefined), "shadow");
  assert.equal(effectiveMode("invite", "invite"), "invite");
  assert.equal(effectiveMode("invite", "passed"), "invite");
  assert.equal(effectiveMode("on", "invite"), "shadow");
  assert.ok(!opens({ id: "acct_other", email: "one@example.test" }, { ...env, GENESIS_RELEASE_GATES: undefined }));
});

test("an empty list, a wrong limit and a limit of nobody let nobody in", () => {
  const one = { id: "acct_other", email: "one@example.test" };
  for (const more of [{ GENESIS_INVITED: undefined }, { GENESIS_INVITED: " , \n" }, { GENESIS_INVITED_MOST: "0" }, { GENESIS_INVITED_MOST: "ten" }, { GENESIS_INVITED_MOST: "-1" }])
    assert.ok(!opens(one, { ...env, ...more }), JSON.stringify(more));
});

test("no more people than the limit, the first ones, and nobody counted twice", () => {
  const many = Array.from({ length: 40 }, (_, i) => `p${i}@example.test`);
  const all = invitedPeople(["P0@example.test", ...many].join(","), undefined);
  assert.equal(all.size, INVITED_MOST);
  assert.ok(all.has("p24@example.test") && !all.has("p25@example.test"));
  assert.deepEqual([...invitedPeople(many.join(" "), "3")], many.slice(0, 3));
});

test("nobody's footage is compared in the background while the editor is by invitation", async () => {
  let calls = 0;
  const fetcher = (async () => (calls++, new Response("{}"))) as typeof fetch;
  const r = await startShadowEdit("acct_other", [{ data: new Uint8Array(1), type: "video/mp4" }], { instruction: "x" }, { consented: true, cfg: genesisConfig(env), fetcher });
  assert.equal(r.started, false);
  assert.equal(calls, 0);
});
