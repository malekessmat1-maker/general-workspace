import { test } from "node:test";
import assert from "node:assert/strict";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { convexSiteUrl, eraBackend, parseBackend } from "../src/lib/backend.ts";
import { GATEWAY_CALL, RpcError, convexErrorParts, createGatewayRpc, jsonArgs, type GatewayClient } from "../src/lib/convex/transport.ts";
import { CONVEX_ID, isRowId, isRowIdLoose, rowId } from "../src/lib/ids.ts";
import { editSource } from "../src/lib/saved-edit.ts";
import { CONVEX_WEBHOOK_PATHS, forwardWebhookToConvex } from "../src/lib/convex/webhooks.ts";
import { convexAuthCookieNames, expiredCookie } from "../src/lib/convex/auth-cookies.ts";
import { ACCOUNT_FUNCTIONS, convexAuthFlows, friendlyAuthError, supabaseAuthFlows, type ConvexAuthActions, type ConvexCaller } from "../src/lib/auth/flows.ts";

/** Run fn with these env values set (undefined unsets), then put the old ones back. */
async function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const old: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    old[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    return await fn();
  } finally {
    for (const k of Object.keys(old)) {
      if (old[k] === undefined) delete process.env[k];
      else process.env[k] = old[k];
    }
  }
}

const CONVEX_JOB = "jd7a4c1x9m2kq8w3n5r6t0v2b4e6g8h1"; // shape of a Convex document id
const UUID = "11111111-1111-4111-8111-111111111111";

// ── the switch ─────────────────────────────────────────────────────────────

test("backend switch: Supabase unless ERA_BACKEND / NEXT_PUBLIC_ERA_BACKEND says convex", async () => {
  assert.equal(parseBackend(undefined), "supabase");
  assert.equal(parseBackend(""), "supabase");
  assert.equal(parseBackend("supabase"), "supabase");
  assert.equal(parseBackend("convx"), "supabase", "a typo never switches production");
  assert.equal(parseBackend(" Convex "), "convex");
  await withEnv({ ERA_BACKEND: undefined, NEXT_PUBLIC_ERA_BACKEND: undefined }, () => assert.equal(eraBackend(), "supabase"));
  await withEnv({ ERA_BACKEND: "convex", NEXT_PUBLIC_ERA_BACKEND: undefined }, () => assert.equal(eraBackend(), "convex"));
  await withEnv({ ERA_BACKEND: undefined, NEXT_PUBLIC_ERA_BACKEND: "convex" }, () => assert.equal(eraBackend(), "convex"));
  await withEnv({ ERA_BACKEND: "supabase", NEXT_PUBLIC_ERA_BACKEND: "convex" }, () => assert.equal(eraBackend(), "supabase", "the server switch wins"));
});

test("Convex HTTP-actions origin: explicit, .convex.cloud → .convex.site, local backend one port up", () => {
  assert.equal(convexSiteUrl({ CONVEX_SITE_URL: "https://x.example/" }), "https://x.example");
  assert.equal(convexSiteUrl({ NEXT_PUBLIC_CONVEX_URL: "https://happy-otter-123.convex.cloud" }), "https://happy-otter-123.convex.site");
  assert.equal(convexSiteUrl({ NEXT_PUBLIC_CONVEX_URL: "http://127.0.0.1:3210" }), "http://127.0.0.1:3211");
  assert.equal(convexSiteUrl({}), "");
  assert.equal(convexSiteUrl({ NEXT_PUBLIC_CONVEX_URL: "not a url" }), "");
});

// ── the RPC transport ──────────────────────────────────────────────────────

function fakeClient(reply: (args: { token: string; fn: string; args?: Record<string, unknown> }) => unknown) {
  const calls: { name: string; args: { token: string; fn: string; args?: Record<string, unknown> }; options?: { skipQueue: boolean } }[] = [];
  const client: GatewayClient = {
    async mutation(ref, args, options) {
      calls.push({ name: getFunctionName(ref), args, options });
      return reply(args);
    },
  };
  return { client, calls };
}

test("transport: gateway:call with the server token, the RPC name and its p_* arguments", async () => {
  const { client, calls } = fakeClient(() => ({ balance_tenths: 85, plan: "scene" }));
  const rpc = createGatewayRpc(client, "server-token-0123456789");
  const out = await rpc<{ balance_tenths: number }>("server_claude_wallet", { p_user_id: UUID });
  assert.deepEqual(out, { balance_tenths: 85, plan: "scene" });
  assert.equal(getFunctionName(GATEWAY_CALL), "gateway:call");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "gateway:call");
  assert.deepEqual(calls[0].args, { token: "server-token-0123456789", fn: "server_claude_wallet", args: { p_user_id: UUID } });
  assert.deepEqual(calls[0].options, { skipQueue: true }, "server calls are not serialised behind each other");
});

test("transport: arguments are sent as JSON, like supabase-js (undefined dropped, Dates as strings)", async () => {
  const { client, calls } = fakeClient(() => null);
  const rpc = createGatewayRpc(client, "t".repeat(20));
  const at = new Date("2026-11-03T10:00:00.000Z");
  await rpc("server_claude_start_job", { p_user_id: UUID, p_parent: undefined, p_list: [1, undefined], p_at: at, p_est: { a: 0.01 } });
  assert.deepEqual(calls[0].args.args, { p_user_id: UUID, p_list: [1, null], p_at: "2026-11-03T10:00:00.000Z", p_est: { a: 0.01 } });
  assert.deepEqual(jsonArgs({ a: undefined }), {});
});

test("transport: a void result is null, as from Supabase", async () => {
  const rpc = createGatewayRpc(fakeClient(() => undefined).client, "t".repeat(20));
  assert.equal(await rpc("server_billing_mark_event", { p_event_id: "e" }), null);
});

test("transport: failures throw '<fn>: <message>' like the Supabase transport, with the SQLSTATE", async () => {
  const fail = (err: unknown) => createGatewayRpc({ mutation: async () => { throw err; } }, "t".repeat(20));
  await assert.rejects(fail(new ConvexError({ code: "P0002", message: "customer not found" }))("server_epoch_set_mode", {}), (e: unknown) => {
    assert.ok(e instanceof Error && e instanceof RpcError);
    assert.equal(e.message, "server_epoch_set_mode: customer not found");
    assert.equal(e.code, "P0002");
    return true;
  });
  await assert.rejects(fail(new ConvexError({ code: "42501", message: "forbidden" }))("server_claude_wallet", {}), /^Error: server_claude_wallet: forbidden$|server_claude_wallet: forbidden/);
  await assert.rejects(fail(new ConvexError("plain"))("server_x", {}), (e: RpcError) => e.message === "server_x: plain" && e.code === null);
  // A non-ConvexError: Convex's framing is removed.
  await assert.rejects(
    fail(new Error("[CONVEX M(gateway:call)] [Request ID: 0a1b2c] Server Error\nUncaught Error: unknown function server_nope\n    at runRpc"))("server_nope", {}),
    (e: RpcError) => e.message === "server_nope: unknown function server_nope",
  );
  await assert.rejects(fail(new Error("fetch failed"))("server_y", {}), (e: RpcError) => e.message === "server_y: fetch failed");
  // The callers' own checks keep working on the mapped message.
  const e = await fail(new ConvexError({ code: "P0002", message: "user not found" }))("server_epoch_set_mode", {}).catch((x: Error) => x);
  assert.ok((e as Error).message.includes("not found"));
  assert.deepEqual(convexErrorParts(new ConvexError({ code: "23514", message: "too long" })), { message: "too long", code: "23514" });
});

// ── ids ────────────────────────────────────────────────────────────────────

test("ids: Supabase accepts uuids only (unchanged); Convex also accepts Convex ids", () => {
  assert.ok(CONVEX_ID.test(CONVEX_JOB));
  assert.equal(isRowId(UUID, "supabase"), true);
  assert.equal(isRowId(CONVEX_JOB, "supabase"), false);
  assert.equal(isRowId(CONVEX_JOB, "convex"), true);
  assert.equal(isRowId(UUID, "convex"), true, "imported rows keep answering to their uuid");
  for (const bad of ["", "../etc/passwd", "ERA-ABC123", "JD7A4C1X9M2KQ8W3N5R6T0V2B4E6G8H1", "short1", 42, null]) {
    assert.equal(isRowId(bad, "convex"), false, String(bad));
  }
  // the loose form keeps the old regex's behaviour for uuids
  assert.equal(isRowIdLoose("11111111-1111-1111-1111-111111111111", "supabase"), true);
  assert.equal(isRowId("11111111-1111-1111-1111-111111111111", "supabase"), false, "z.uuid() is stricter, as before");
  assert.equal(isRowIdLoose(CONVEX_JOB, "supabase"), false);
  assert.equal(isRowIdLoose(CONVEX_JOB, "convex"), true);
});

test("ids: zod schemas follow the switch at parse time", async () => {
  await withEnv({ ERA_BACKEND: undefined, NEXT_PUBLIC_ERA_BACKEND: undefined }, () => {
    assert.equal(rowId().safeParse(CONVEX_JOB).success, false);
    assert.equal(editSource.safeParse(CONVEX_JOB).success, false);
    assert.equal(editSource.safeParse(UUID).success, true);
  });
  await withEnv({ ERA_BACKEND: "convex" }, () => {
    assert.equal(rowId().safeParse(CONVEX_JOB).success, true);
    assert.equal(editSource.safeParse(CONVEX_JOB).success, true);
    assert.equal(editSource.safeParse("delivery").success, true);
    assert.equal(rowId().safeParse("x").success, false);
  });
});

// ── webhooks ───────────────────────────────────────────────────────────────

test("webhooks: Supabase runs the route as before (no forwarding)", async () => {
  const req = new Request("https://era.example/api/stripe/webhook", { method: "POST", body: "{}" });
  assert.equal(await forwardWebhookToConvex(req, CONVEX_WEBHOOK_PATHS.stripe, { backendIsConvex: false }), null);
});

test("webhooks: Convex forwards the raw body and signature headers to the HTTP action and relays its reply", async () => {
  const raw = '{"id":"evt_1","type":"invoice.paid"}  ';
  const req = new Request("https://era.example/api/stripe/webhook", {
    method: "POST",
    body: raw,
    headers: { "stripe-signature": "t=1,v1=abc", "content-type": "application/json", host: "era.example", "x-forwarded-for": "1.2.3.4" },
  });
  let seen: { url: string; body: string; headers: Headers } | null = null;
  const fetchImpl = (async (url: string, init: RequestInit) => {
    seen = { url, body: new TextDecoder().decode(init.body as ArrayBuffer), headers: new Headers(init.headers) };
    return new Response('{"error":"Invalid signature"}', { status: 400, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  const res = await forwardWebhookToConvex(req, CONVEX_WEBHOOK_PATHS.stripe, { backendIsConvex: true, siteUrl: "http://127.0.0.1:3211", fetchImpl });
  assert.ok(res);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "Invalid signature" });
  assert.ok(seen);
  const s = seen as { url: string; body: string; headers: Headers };
  assert.equal(s.url, "http://127.0.0.1:3211/stripe/webhook");
  assert.equal(s.body, raw, "byte-for-byte, so the signature still verifies");
  assert.equal(s.headers.get("stripe-signature"), "t=1,v1=abc");
  assert.equal(s.headers.get("host"), null);
  assert.equal(s.headers.get("x-forwarded-for"), null);
  assert.equal(CONVEX_WEBHOOK_PATHS.billing("mock"), "/billing/webhook/mock");
});

test("webhooks: Convex without a site URL asks the provider to retry; failures are 502; huge bodies 413", async () => {
  const mk = (body = "{}") => new Request("https://era.example/api/kashier/webhook", { method: "POST", body });
  assert.equal((await forwardWebhookToConvex(mk(), "/kashier/webhook", { backendIsConvex: true, siteUrl: "" }))?.status, 503);
  const down = (async () => { throw new Error("ECONNREFUSED"); }) as unknown as typeof fetch;
  const orig = console.error;
  console.error = () => {};
  try {
    assert.equal((await forwardWebhookToConvex(mk(), "/kashier/webhook", { backendIsConvex: true, siteUrl: "http://127.0.0.1:3211", fetchImpl: down }))?.status, 502);
  } finally {
    console.error = orig;
  }
  assert.equal((await forwardWebhookToConvex(mk("x".repeat(20)), "/kashier/webhook", { backendIsConvex: true, siteUrl: "http://s", maxBytes: 10 }))?.status, 413);
});

// ── auth (Convex Auth) ─────────────────────────────────────────────────────

function fakeConvexAuth(reply: (provider: string, params: Record<string, string>) => { signingIn: boolean } | Error) {
  const signIns: Record<string, string>[] = [];
  const calls: { kind: string; ref: string; args: unknown }[] = [];
  let signedOut = 0;
  const actions: ConvexAuthActions = {
    async signIn(provider, params) {
      assert.equal(provider, "password");
      signIns.push(params);
      const r = reply(provider, params);
      if (r instanceof Error) throw r;
      return r;
    },
    async signOut() {
      signedOut++;
    },
  };
  const client: ConvexCaller = {
    async mutation(ref, args) {
      calls.push({ kind: "mutation", ref: getFunctionName(ref), args });
      return null;
    },
    async action(ref, args) {
      calls.push({ kind: "action", ref: getFunctionName(ref), args });
      return null;
    },
  };
  return { auth: convexAuthFlows(actions, client), signIns, calls, signedOut: () => signedOut };
}

test("auth (Convex): sign in, and an unconfirmed account gets a code", async () => {
  const ok = fakeConvexAuth(() => ({ signingIn: true }));
  assert.equal(await ok.auth.signIn("a@example.test", "pw-12345678"), "signedIn");
  assert.deepEqual(ok.signIns[0], { email: "a@example.test", password: "pw-12345678", flow: "signIn" });
  const unconfirmed = fakeConvexAuth(() => ({ signingIn: false }));
  assert.equal(await unconfirmed.auth.signIn("a@example.test", "pw-12345678"), "needsCode");
  const wrong = fakeConvexAuth(() => new Error("[CONVEX A(auth:signIn)] [Request ID: 1] Server Error Uncaught ConvexError: InvalidCredentials"));
  await assert.rejects(wrong.auth.signIn("a@example.test", "nope"), (e: Error) => friendlyAuthError(e.message) === "That email and password don’t match. Try again or reset your password.");
});

test("auth (Convex): sign up sends a code; an existing account is reported, not created", async () => {
  const f = fakeConvexAuth(() => ({ signingIn: false }));
  assert.equal(await f.auth.signUp("new@example.test", "pw-12345678", "Nia", "/create"), "needsCode");
  assert.deepEqual(f.signIns[0], { email: "new@example.test", password: "pw-12345678", name: "Nia", flow: "signUp" });
  const exists = fakeConvexAuth(() => new Error("Uncaught ConvexError: AccountExists"));
  assert.equal(await exists.auth.signUp("old@example.test", "pw-12345678", "", "/create"), "exists");
});

test("auth (Convex): confirmation code, resend, reset with code + new password", async () => {
  const f = fakeConvexAuth((_p, params) => ({ signingIn: params.code !== "00000000" }));
  await f.auth.verifyCode("a@example.test", "12345678", "signup");
  assert.deepEqual(f.signIns.at(-1), { email: "a@example.test", code: "12345678", flow: "email-verification" });
  await assert.rejects(f.auth.verifyCode("a@example.test", "00000000", "signup"), /InvalidCode/);
  await f.auth.resendCode("a@example.test", "signup", "pw-12345678");
  assert.deepEqual(f.signIns.at(-1), { email: "a@example.test", password: "pw-12345678", flow: "signIn" });
  await assert.rejects(f.auth.resendCode("a@example.test", "signup"), /Log in again/);
  await f.auth.sendReset("a@example.test");
  assert.deepEqual(f.signIns.at(-1), { email: "a@example.test", flow: "reset" });
  assert.ok(f.auth.resetWithCode);
  await f.auth.resetWithCode("a@example.test", "12345678", "new-password-1");
  assert.deepEqual(f.signIns.at(-1), { email: "a@example.test", code: "12345678", newPassword: "new-password-1", flow: "reset-verification" });
  await assert.rejects(f.auth.resetWithCode("a@example.test", "00000000", "new-password-1"), /InvalidCode/);
});

test("auth (Convex): profile, keys, password and sign-out-everywhere go to convex/account.ts", async () => {
  const f = fakeConvexAuth(() => ({ signingIn: true }));
  await f.auth.updateProfile("Nia");
  await f.auth.revokeApiKey("k1");
  await f.auth.updatePassword("new-password-1");
  await f.auth.signOutEverywhere();
  assert.deepEqual(f.calls, [
    { kind: "mutation", ref: "account:updateProfile", args: { full_name: "Nia" } },
    { kind: "mutation", ref: "account:revokeApiKey", args: { id: "k1" } },
    { kind: "action", ref: "account:changePassword", args: { password: "new-password-1" } },
    { kind: "action", ref: "account:signOutEverywhere", args: {} },
  ]);
  assert.equal(f.signedOut(), 1);
  assert.equal(getFunctionName(ACCOUNT_FUNCTIONS.updateProfile), "account:updateProfile");
});

test("auth (Convex): without the provider (not configured) every action explains itself", async () => {
  const auth = convexAuthFlows(undefined, undefined);
  await assert.rejects(auth.signIn("a@example.test", "x"), /aren't connected/);
});

test("auth: Supabase flows are the supabase-js calls they were", async () => {
  const seen: unknown[] = [];
  const sb = {
    auth: {
      signInWithPassword: async (a: unknown) => (seen.push(["signIn", a]), { error: { message: "Email not confirmed" } }),
      resend: async (a: unknown) => (seen.push(["resend", a]), { error: null }),
    },
  };
  const auth = supabaseAuthFlows(() => sb as never);
  assert.equal(auth.backend, "supabase");
  assert.equal(auth.resetWithCode, null, "Supabase sets the new password on /reset-password");
  assert.equal(await auth.signIn("a@example.test", "pw"), "needsCode");
  assert.deepEqual(seen, [["signIn", { email: "a@example.test", password: "pw" }], ["resend", { type: "signup", email: "a@example.test" }]]);
});

test("auth: customer copy for both backends' failures, never Convex's framing", () => {
  assert.equal(friendlyAuthError("Invalid login credentials"), "That email and password don’t match. Try again or reset your password.");
  assert.equal(friendlyAuthError("Uncaught ConvexError: InvalidCredentials"), "That email and password don’t match. Try again or reset your password.");
  assert.equal(friendlyAuthError("AccountExists"), "That email already has an account. Log in instead.");
  assert.equal(friendlyAuthError("TooManyAttempts"), "Too many attempts. Please wait a minute and try again.");
  assert.equal(friendlyAuthError("InvalidCode"), "That code is wrong or has expired. Check the latest email, or send a new code.");
  assert.equal(friendlyAuthError("[CONVEX A(auth:signIn)] [Request ID: 9] Server Error"), "Something went wrong. Please try again.");
  assert.equal(friendlyAuthError("Some other message"), "Some other message");
});

test("auth (Convex): session cookies are dropped on sign-out, with the __Host- prefix off localhost", () => {
  assert.deepEqual(convexAuthCookieNames("localhost:3000"), ["__convexAuthJWT", "__convexAuthRefreshToken", "__convexAuthOAuthVerifier"]);
  assert.deepEqual(convexAuthCookieNames("era-ai.com"), ["__Host-__convexAuthJWT", "__Host-__convexAuthRefreshToken", "__Host-__convexAuthOAuthVerifier"]);
  assert.equal(expiredCookie("era-ai.com").secure, true);
  assert.equal(expiredCookie("127.0.0.1:3000").secure, false);
  assert.equal(expiredCookie("era-ai.com").expires.getTime(), 0);
});
