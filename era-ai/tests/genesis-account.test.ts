import assert from "node:assert/strict";
import { test } from "node:test";
import { EditorUnreachable, removeWithEditor } from "../src/lib/genesis/account.ts";
import type { GenesisConfig } from "../src/lib/genesis/config.ts";
import { forgetFiles } from "../src/lib/storage/forget.ts";
import type { StorageDriver } from "../src/lib/storage/types.ts";

const cfg = (mode: GenesisConfig["mode"] = "on"): GenesisConfig => ({ url: "http://127.0.0.1:9", key: "k".repeat(32), mode, timeoutMs: 1000 });
const WHO = "5b1f0c9e-0000-4000-8000-000000000001";

/** An editor that answers with these, in the order it is asked, and what it and Era were asked. */
function editor(answers: Record<string, number | "down" | Record<string, unknown>>) {
  const asked: string[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    const step = `${init.method} ${new URL(url).pathname}`;
    asked.push(step);
    const a = answers[step] ?? {};
    if (a === "down") throw new Error("connection refused");
    return typeof a === "number" ? new Response(JSON.stringify({ detail: "no" }), { status: a }) : Response.json(a);
  }) as unknown as typeof fetch;
  const era = (result: { ok: boolean; code?: string }) => async () => {
    asked.push("era removes");
    return result;
  };
  return { asked, fetcher, era };
}
const CLOSE = "POST /v1/account/close";
const OPEN = "POST /v1/account/reopen";
const ERASE = "DELETE /v1/account";

test("deleting an account: the editor closes it, Era removes it, the editor erases everything", async () => {
  const e = editor({ [ERASE]: { verified_absent: true } });
  assert.deepEqual(await removeWithEditor(WHO, e.era({ ok: true }), cfg(), e.fetcher), { result: { ok: true }, editor: "erased" });
  assert.deepEqual(e.asked, [CLOSE, "era removes", ERASE]);
});

test("an account that has to stay is opened again and nothing is erased", async () => {
  const e = editor({});
  const r = await removeWithEditor(WHO, e.era({ ok: false, code: "subscription_active" }), cfg(), e.fetcher);
  assert.deepEqual(r, { result: { ok: false, code: "subscription_active" }, editor: "none" });
  assert.deepEqual(e.asked, [CLOSE, "era removes", OPEN]);
  const f = editor({});
  await assert.rejects(removeWithEditor(WHO, () => Promise.reject(new Error("database away")), cfg(), f.fetcher), /database away/);
  assert.deepEqual(f.asked, [CLOSE, OPEN]);
});

test("an editor that cannot be reached: nothing is deleted anywhere, and the customer reads why", async () => {
  for (const answer of ["down", 500, 401] as const) {
    const e = editor({ [CLOSE]: answer });
    await assert.rejects(removeWithEditor(WHO, e.era({ ok: true }), cfg(), e.fetcher), (err: Error) => err instanceof EditorUnreachable && /Nothing was deleted/.test(err.message));
    assert.deepEqual(e.asked, [CLOSE]);
  }
});

test("an editor from before this step can still erase; one that is switched off is never in the way", async () => {
  const older = editor({ [CLOSE]: 404, [ERASE]: { verified_absent: true } });
  assert.equal((await removeWithEditor(WHO, older.era({ ok: true }), cfg(), older.fetcher)).editor, "erased");
  const off = editor({ [CLOSE]: "down", [ERASE]: "down" });
  assert.deepEqual(await removeWithEditor(WHO, off.era({ ok: true }), cfg("off"), off.fetcher), { result: { ok: true }, editor: "later" });
  const none = editor({});
  assert.deepEqual(await removeWithEditor(WHO, none.era({ ok: true }), null, none.fetcher), { result: { ok: true }, editor: "none" });
  assert.deepEqual(none.asked, ["era removes"]);
});

test("an erase that is not confirmed is said, not hidden", async () => {
  for (const answer of ["down", 500, { verified_absent: false }] as const) {
    const e = editor({ [ERASE]: answer });
    assert.deepEqual(await removeWithEditor(WHO, e.era({ ok: true }), cfg(), e.fetcher), { result: { ok: true }, editor: "later" });
  }
});

test("a deleted customer's stored files: every folder of theirs, also an upload no record names, and nobody else's", async () => {
  const files = new Set([
    `uploads/${WHO}/2026-12-23/a.mp4`, `uploads/${WHO}/refs/logo.png`, `results/${WHO}/renders/r.mp4`, `reviews/${WHO}/l/v1-abcd.mp4`, `records/${WHO}/dna/one.json`,
    `uploads/${WHO}2/b.mp4`, "uploads/other/c.mp4", "ops/status-probe.txt",
  ]);
  const store = (name: "r2" | "blob", broken?: string) =>
    ({
      name,
      list: async (prefix: string) => {
        if (prefix.startsWith(broken ?? "-")) throw new Error("away");
        return [...files].filter((k) => k.startsWith(prefix));
      },
      remove: async (keys: readonly string[]) => keys.forEach((k) => files.delete(k)),
    }) as unknown as StorageDriver;
  assert.deepEqual(await forgetFiles(WHO, [store("r2")]), []);
  assert.deepEqual([...files], [`uploads/${WHO}2/b.mp4`, "uploads/other/c.mp4", "ops/status-probe.txt"]);
  assert.deepEqual(await forgetFiles(WHO, [store("r2", "results/"), store("blob")]), ["r2/results"]);
  await assert.rejects(forgetFiles("..", [store("r2")]), /not an account id/);
  await assert.rejects(forgetFiles("", [store("r2")]), /not an account id/);
});
