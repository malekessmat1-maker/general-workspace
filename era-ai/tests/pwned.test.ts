import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PWNED_PASSWORD, isPwnedPassword, newPasswordIn, pwnedCount } from "../src/lib/auth/pwned.ts";
import { convexAuthFlows, friendlyAuthError, type ConvexAuthActions, type ConvexCaller } from "../src/lib/auth/flows.ts";

const sha1 = (s: string) => createHash("sha1").update(s).digest("hex").toUpperCase();

/** A fake range API: answers for one breached password plus padding, and records what was asked. */
function fakeRange(breached: string, count = 42) {
  const asked: { url: string; padding: string | null }[] = [];
  const f = async (url: string, init?: RequestInit) => {
    asked.push({ url, padding: new Headers(init?.headers).get("Add-Padding") });
    const h = sha1(breached);
    const lines = [`${"0".repeat(35)}:0`, `${h.slice(5)}:${count}`, `${"F".repeat(35)}:0`];
    return new Response(url.endsWith(h.slice(0, 5)) ? lines.join("\r\n") : `${"0".repeat(35)}:0`);
  };
  return { f, asked };
}

test("pwnedCount: only the 5-character prefix is sent, with padding; the count comes from the matching suffix", async () => {
  const { f, asked } = fakeRange("password123");
  assert.equal(await pwnedCount("password123", f), 42);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].url, `https://api.pwnedpasswords.com/range/${sha1("password123").slice(0, 5)}`);
  assert.equal(asked[0].padding, "true");
  assert.ok(!asked[0].url.includes("password123"));
  assert.equal(await isPwnedPassword("password123", f), true);
});

test("pwnedCount: an unknown password is 0; padding entries never count", async () => {
  const { f } = fakeRange("password123");
  assert.equal(await pwnedCount("a-long-unique-passphrase-7731", f), 0);
  assert.equal(await isPwnedPassword("a-long-unique-passphrase-7731", f), false);
});

test("pwnedCount fails open: a network error or bad status is null, never a block", async () => {
  assert.equal(await pwnedCount("password123", async () => { throw new Error("offline"); }), null);
  assert.equal(await pwnedCount("password123", async () => new Response("busy", { status: 503 })), null);
  assert.equal(await isPwnedPassword("password123", async () => { throw new Error("offline"); }), false);
});

test("newPasswordIn: only sign-up and reset-with-code carry a new password to check", () => {
  const signIn = (params: Record<string, unknown>) => ({ action: "auth:signIn", args: { provider: "password", params } });
  assert.equal(newPasswordIn(signIn({ email: "a@x.test", password: "pw-1", flow: "signUp" })), "pw-1");
  assert.equal(newPasswordIn(signIn({ email: "a@x.test", code: "1", newPassword: "pw-2", flow: "reset-verification" })), "pw-2");
  assert.equal(newPasswordIn(signIn({ email: "a@x.test", password: "pw-1", flow: "signIn" })), null);
  assert.equal(newPasswordIn(signIn({ email: "a@x.test", flow: "reset" })), null);
  assert.equal(newPasswordIn({ action: "auth:signOut", args: {} }), null);
  assert.equal(newPasswordIn({ action: "auth:signIn", args: { refreshToken: "x" } }), null);
  assert.equal(newPasswordIn(null), null);
  assert.equal(newPasswordIn("nope"), null);
});

test("Settings password change: a breached password stops before Convex, with customer copy", async () => {
  const calls: string[] = [];
  const client = { action: async (ref: unknown) => { calls.push(String(ref)); return null; }, mutation: async () => null } as unknown as ConvexCaller;
  const actions = { signIn: async () => ({ signingIn: true }), signOut: async () => undefined } as unknown as ConvexAuthActions;
  const auth = convexAuthFlows(actions, client, async (pw) => {
    if (pw === "password123") throw new Error(PWNED_PASSWORD);
  });
  await assert.rejects(auth.updatePassword("password123"), new RegExp(PWNED_PASSWORD));
  assert.equal(calls.length, 0);
  await auth.updatePassword("a-long-unique-passphrase-7731");
  assert.equal(calls.length, 1);
  assert.match(friendlyAuthError(PWNED_PASSWORD), /data breach/);
});
