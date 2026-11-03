import bcrypt from "bcryptjs";
import { exportJWK, exportPKCS8, generateKeyPair } from "jose";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { isBcrypt, passwordCrypto } from "./auth";
import { idOf, newUser, rpc, setup, TOKEN, type T } from "./test.helpers";

beforeAll(async () => {
  // Throwaway signing keys for Convex Auth's JWTs in this test process only.
  const keys = await generateKeyPair("RS256", { extractable: true });
  process.env.JWT_PRIVATE_KEY = (await exportPKCS8(keys.privateKey)).trimEnd().replace(/\n/g, " ");
  process.env.JWKS = JSON.stringify({ keys: [{ use: "sig", ...(await exportJWK(keys.publicKey)) }] });
  process.env.CONVEX_SITE_URL = "https://test.convex.site";
  process.env.SITE_URL = "http://localhost:3000";
});

const as = async (t: T, user: string) => t.withIdentity({ subject: `${await idOf(t, user)}|session`, issuer: "https://test.convex.site" });

describe("server path (gateway)", () => {
  test("every RPC needs ERA_SERVER_TOKEN; unknown functions are refused", async () => {
    const t = setup();
    await expect(t.mutation(api.gateway.call, { token: "wrong-token-0123456789", fn: "server_billing_status", args: {} })).rejects.toThrow(/forbidden/);
    await expect(t.mutation(api.gateway.call, { token: "", fn: "server_billing_status" })).rejects.toThrow(/forbidden/);
    await expect(t.mutation(api.gateway.call, { token: TOKEN, fn: "server_does_not_exist" })).rejects.toThrow(/unknown function/);
    await expect(t.mutation(api.gateway.call, { token: TOKEN, fn: "toString" })).rejects.toThrow(/unknown function/);
    // the old p_token argument is accepted and ignored, so call sites can move over unchanged
    expect(((await t.mutation(api.gateway.call, { token: TOKEN, fn: "server_billing_status", args: { p_token: "x" } })) as { submissions_blocked: boolean }).submissions_blocked).toBe(true);
    const saved = process.env.ERA_SERVER_TOKEN;
    process.env.ERA_SERVER_TOKEN = "";
    try {
      await expect(t.mutation(api.gateway.call, { token: "", fn: "server_billing_status" })).rejects.toThrow(/forbidden/);
    } finally {
      process.env.ERA_SERVER_TOKEN = saved;
    }
  });

  test("the RPCs themselves are internal: clients cannot call them", async () => {
    const t = setup();
    // They are registered with internalQuery / internalMutation (rpc/*.ts), so only gateway:call (with the token) and
    // Convex's own actions reach them; a signed-in customer holding no token is refused.
    const user = await newUser(t);
    await expect((await as(t, user)).mutation(api.gateway.call, { token: "guess-guess-guess-guess", fn: "server_claude_admin_adjust", args: {} })).rejects.toThrow(/forbidden/);
  });
});

describe("ownership (what RLS enforced)", () => {
  async function world(t: T) {
    const call = rpc(t);
    const ana = await newUser(t, { email: "ana@example.test" });
    const ben = await newUser(t, { email: "ben@example.test" });
    const admin = await newUser(t, { email: "boss@example.test", admin: true, unlimited: true });
    for (const [u, ref] of [[ana, "ERA-ANA001"], [ben, "ERA-BEN001"]] as const) {
      await call("server_create_project", { p_user_id: u, p_ref: ref, p_mode: "edit", p_title: ref, p_prompt: "p", p_aspect: "9:16", p_duration: 10, p_credits: 0 });
    }
    const key = await call<string>("server_create_api_key", { p_user_id: ben, p_name: "ben key", p_prefix: "era_sk_ben", p_hash: "b".repeat(64) });
    return { ana, ben, admin, key };
  }

  test("customers read only their own projects, keys and orders; admins read every project", async () => {
    const t = setup();
    const { ana, ben, admin } = await world(t);
    expect((await (await as(t, ana)).query(api.account.myProjects, {})).map((p) => p.ref)).toEqual(["ERA-ANA001"]);
    expect(await (await as(t, ana)).query(api.account.project, { ref: "ERA-BEN001" })).toBeNull();
    expect((await (await as(t, ben)).query(api.account.project, { ref: "ERA-BEN001" }))?.ref).toBe("ERA-BEN001");
    expect((await (await as(t, admin)).query(api.account.project, { ref: "ERA-BEN001" }))?.ref).toBe("ERA-BEN001");
    expect(await (await as(t, ana)).query(api.account.myApiKeys, {})).toEqual([]);
    expect((await (await as(t, ben)).query(api.account.myApiKeys, {})).map((k) => k.name)).toEqual(["ben key"]);
    expect(await t.query(api.account.myProjects, {})).toEqual([]); // signed out
    expect(await t.query(api.account.profile, {})).toBeNull();
    expect((await (await as(t, ana)).query(api.account.profile, {}))?.email).toBe("ana@example.test");
  });

  test("only the owner revokes a key; only admins use the admin functions", async () => {
    const t = setup();
    const { ana, ben, admin, key } = await world(t);
    expect(await (await as(t, ana)).mutation(api.account.revokeApiKey, { id: key })).toBe(false);
    expect(await rpc(t)("server_resolve_api_key", { p_hash: "b".repeat(64) })).toBe(ben);
    expect(await (await as(t, ben)).mutation(api.account.revokeApiKey, { id: key })).toBe(true);
    expect(await rpc(t)("server_resolve_api_key", { p_hash: "b".repeat(64) })).toBeNull();
    await expect((await as(t, ana)).query(api.account.adminProjects, {})).rejects.toThrow(/forbidden/);
    await expect((await as(t, ana)).mutation(api.account.adminSetProjectStatus, { ref: "ERA-BEN001", status: "delivered", delivery_url: null })).rejects.toThrow(/forbidden/);
    await expect(t.mutation(api.account.updateProfile, { full_name: "x" })).rejects.toThrow(/Log in first/);
    expect((await (await as(t, admin)).query(api.account.adminProjects, {})).length).toBe(2);
    await (await as(t, admin)).mutation(api.account.adminSetProjectStatus, { ref: "ERA-BEN001", status: "delivered", delivery_url: "https://example.test/v.mp4" });
    expect((await (await as(t, ben)).query(api.account.project, { ref: "ERA-BEN001" }))?.status).toBe("delivered");
    expect(await (await as(t, admin)).query(api.account.adminUserByEmail, { email: "BEN@example.test" })).toBe(ben);
  });

  test("server RPCs scope reads to the owner too (another customer's id reads as null)", async () => {
    const t = setup();
    const call = rpc(t);
    const { ana, ben } = await world(t);
    expect(await call("server_project_live", { p_user_id: ana, p_ref: "ERA-BEN001" })).toBe(false);
    expect(await call("server_project_rename", { p_user_id: ana, p_ref: "ERA-BEN001", p_title: "mine now" })).toEqual({ ok: false, code: "not_found" });
    expect((await call("server_list_projects_live", { p_user_id: ben, p_limit: 10 })).map((p: { ref: string }) => p.ref)).toEqual(["ERA-BEN001"]);
    const e = await call("server_epoch_gen_start", { p_user_id: ben, p_kind: "voice", p_credits: 0, p_params: {} });
    expect(await call("server_epoch_gen_get", { p_user_id: ana, p_id: e.job.id })).toBeNull();
    expect(await call("server_epoch_gen_list", { p_user_id: ana })).toEqual([]);
  });
});

describe("passwords (Convex Auth with Supabase's bcrypt hashes)", () => {
  test("verifySecret accepts bcrypt ($2a$ and $2b$) and Scrypt hashes", async () => {
    const a = "$2a$" + bcrypt.hashSync("first password", 4).slice(4);
    expect(isBcrypt(a)).toBe(true);
    expect(await passwordCrypto.verifySecret("first password", a)).toBe(true);
    expect(await passwordCrypto.verifySecret("wrong password", a)).toBe(false);
    const s = await passwordCrypto.hashSecret("second password");
    expect(isBcrypt(s)).toBe(false);
    expect(await passwordCrypto.verifySecret("second password", s)).toBe(true);
    expect(await passwordCrypto.verifySecret("nope", s)).toBe(false);
  });

  test("an imported account signs in with its old password, which is then re-hashed; wrong passwords fail", async () => {
    const t = setup();
    const userId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", { email: "old@example.test", emailVerificationTime: Date.now(), legacy_id: "0f0f0f0f-0000-4000-8000-000000000000" });
      await ctx.db.insert("authAccounts", { userId: id, provider: "password", providerAccountId: "old@example.test", secret: bcrypt.hashSync("legacy pass 1", 4), emailVerified: "old@example.test" });
      return id;
    });
    const secret = () => t.run(async (ctx) => (await ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", "old@example.test")).unique())?.secret ?? "");
    await expect(t.action(api.auth.signIn, { provider: "password", params: { email: "old@example.test", password: "not it at all", flow: "signIn" } })).rejects.toThrow();
    expect(isBcrypt(await secret())).toBe(true);
    const first = await t.action(api.auth.signIn, { provider: "password", params: { email: "old@example.test", password: "legacy pass 1", flow: "signIn" } });
    expect(first.tokens?.token).toBeTruthy();
    expect(isBcrypt(await secret())).toBe(false); // now Scrypt
    const second = await t.action(api.auth.signIn, { provider: "password", params: { email: "OLD@example.test", password: "legacy pass 1", flow: "signIn" } });
    expect(second.tokens?.token).toBeTruthy();
    const sessions = await t.run((ctx) => ctx.db.query("authSessions").collect());
    expect(sessions.every((s) => s.userId === (userId as Id<"users">))).toBe(true);
  });

  test("a new sign-up confirms its email with a code; a confirmed admin address becomes admin and unlimited", async () => {
    const t = setup();
    await t.run((ctx) => ctx.db.insert("admin_emails", { email: "boss@example.test" }));
    const sent: { to: string[]; text: string }[] = [];
    process.env.RESEND_API_KEY = "re_test_only";
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      sent.push(JSON.parse(init.body));
      return new Response("{}", { status: 200 });
    });
    try {
      const started = await t.action(api.auth.signIn, { provider: "password", params: { email: "Boss@example.test", password: "long enough 1", flow: "signUp", name: "Boss" } });
      expect(started.tokens ?? null).toBeNull(); // not signed in until the email is confirmed
      let user = await t.run((ctx) => ctx.db.query("users").withIndex("email", (q) => q.eq("email", "boss@example.test")).unique());
      expect(user).toMatchObject({ full_name: "Boss", is_admin: false, unlimited: false });
      expect(await rpc(t)("server_claude_wallet", { p_user_id: user!._id })).toMatchObject({ balance_tenths: 0 }); // no free tier
      expect(sent[0].to).toEqual(["boss@example.test"]);
      const code = /\n\n(\d{8})\n\n/.exec(sent[0].text)![1];
      await expect(t.action(api.auth.signIn, { provider: "password", params: { email: "boss@example.test", code: "00000000", flow: "email-verification" } })).rejects.toThrow();
      const done = await t.action(api.auth.signIn, { provider: "password", params: { email: "boss@example.test", code, flow: "email-verification" } });
      expect(done.tokens?.token).toBeTruthy();
      user = await t.run((ctx) => ctx.db.get(user!._id));
      expect(user).toMatchObject({ is_admin: true, unlimited: true });
    } finally {
      vi.unstubAllGlobals();
      delete process.env.RESEND_API_KEY;
    }
  });
});
