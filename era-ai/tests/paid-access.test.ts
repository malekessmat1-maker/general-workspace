import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mayStart, openToEveryone } from "../src/lib/paid-access.ts";

const person = { email: "partner@example.com", is_admin: false, unlimited: false };

test("only invited people, administrators and unlimited accounts start paid work; a mistake in the setting opens nothing", () => {
  assert.equal(mayStart(person, {}), false);
  assert.equal(mayStart(null, { ERA_PAID_ACCESS: "everyone" }), false);
  assert.equal(mayStart({ ...person, is_admin: true }, {}), true);
  assert.equal(mayStart({ ...person, unlimited: true }, {}), true);
  assert.equal(mayStart(person, { GENESIS_INVITED: "Partner@Example.com" }), true);
  assert.equal(mayStart({ ...person, email: "partner+x@example.com" }, { GENESIS_INVITED: "partner@example.com" }), false);
  assert.equal(mayStart({ ...person, email: null }, { GENESIS_INVITED: "," }), false);
  for (const v of ["", "true", "on", "Everyone!", undefined]) assert.equal(openToEveryone({ ERA_PAID_ACCESS: v }), false, String(v));
  assert.equal(mayStart(person, { ERA_PAID_ACCESS: "everyone" }), true);
});

test("every way to paid work asks: plans, hand edits, renders, the editor's features, voices and machines started ahead", () => {
  const at = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  assert.match(at("lib/claude/server.ts"), /createClaudeService\(\{ allowed: paidAllowed,/);
  assert.match(at("lib/render/server.ts"), /createRenderService\(\{ allowed: paidAllowed,/);
  assert.equal(at("lib/claude/service.ts").match(/deps\.allowed && !\(await deps\.allowed\(req\.userId\)\)/g)?.length, 2);
  assert.match(at("lib/render/service.ts"), /deps\.allowed && !\(await deps\.allowed\(userId\)\)/);
  assert.match(at("lib/epoch/server.ts"), /!\(await paidAllowed\(account\.id\)\)\) return \[\]/);
  assert.equal(at("lib/voice/epoch-voiceover.ts").match(/await paidAllowed\(userId\)/g)?.length, 2);
  assert.match(at("app/api/uploads/route.ts"), /if \(await paidAllowed\(user\.id\)\) await getBoxLauncher\(\)\.warm/);
});

test("whoever may use the new editor starts there from every general way in, never unknowingly in the earlier one", () => {
  const at = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  for (const page of ["create", "edit", "chat", "welcome"]) assert.match(at(`app/${page}/page.tsx`), /await toNewEditor\(/, page);
  assert.match(at("lib/genesis/pages.ts"), /if \(account && genesisFor\(account\)\) redirect\("\/genesis"\);/);
});
