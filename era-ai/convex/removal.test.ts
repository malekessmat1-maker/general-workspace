import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { ceiling, fund, idOf, job, newUser, rpc, setup } from "./test.helpers";

describe("deleting a chat or an account", () => {
  test("a chat's prompts, plans and transcripts go; the rows stay as shells; it is no longer listed", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 20);
    const ex = (await call("server_claude_start_job", job(user))).job;
    expect(await call("server_claude_chat_remove", { p_user_id: user, p_export_id: ex.id })).toEqual({ ok: false, code: "in_progress" });
    await call("server_claude_finish_job", { p_job_id: ex.id, p_ok: true, p_cost_usd: 0.01 });
    const rev = (await call("server_claude_start_job", job(user, { p_job_type: "revision", p_parent_job_id: ex.id }))).job;
    await call("server_claude_finish_job", { p_job_id: rev.id, p_ok: true, p_cost_usd: 0.01 });
    const other = await newUser(t);
    expect(await call("server_claude_chat_remove", { p_user_id: other, p_export_id: ex.id })).toEqual({ ok: false, code: "not_found" });
    expect(await call("server_claude_chat_remove", { p_user_id: user, p_export_id: ex.id })).toEqual({ ok: true, keys: [] });
    expect(await call("server_claude_job", { p_job_id: ex.id, p_user_id: user })).toBeNull();
    expect(await call("server_claude_thread", { p_user_id: user, p_export_id: ex.id })).toBeNull();
    expect(await call("server_claude_chats", { p_user_id: user })).toEqual([]);
    const rows = await t.run((ctx) => ctx.db.query("claude_jobs").collect());
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r).toMatchObject({ input: { removed: true }, output: null });
    expect(await call("server_claude_chat_remove", { p_user_id: user, p_export_id: ex.id })).toEqual({ ok: false, code: "not_found" });
  });

  test("an account: refused while subscribed; then sign-ins, sessions, name and email go", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t, { email: "gone@example.test" });
    const id = await idOf(t, user);
    await ceiling(t, 100);
    await fund(t, user, 20);
    const ex = (await call("server_claude_start_job", job(user))).job;
    await call("server_claude_finish_job", { p_job_id: ex.id, p_ok: true, p_cost_usd: 0.01 });
    const now = new Date().toISOString();
    const sub = await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", { userId: id, provider: "password", providerAccountId: "gone@example.test", secret: "x" });
      const s = await ctx.db.insert("authSessions", { userId: id, expirationTime: Date.now() + 1e6 });
      await ctx.db.insert("authRefreshTokens", { sessionId: s, expirationTime: Date.now() + 1e6 });
      return ctx.db.insert("billing_subscriptions", {
        provider: "stripe", provider_subscription_id: "sub_1", user_id: id, customer_ref: null, price_ref: null, plan_id: null, status: "active",
        current_period_end: null, cancel_at_period_end: false, ended_at: null, payment_method_status: "present", payment_method_updated_at: null,
        last_payment_failed_at: null, provider_updated_at: now, created_at: now, updated_at: now, legacy_id: null,
      });
    });
    expect(await call("server_account_remove", { p_user_id: user })).toEqual({ ok: false, code: "subscription_active" });
    await t.run((ctx) => ctx.db.patch("billing_subscriptions", sub, { status: "canceled", ended_at: now }));
    expect(await call("server_account_remove", { p_user_id: user })).toMatchObject({ ok: true });
    const left = await t.run(async (ctx) => ({
      user: await ctx.db.get("users", id),
      accounts: await ctx.db.query("authAccounts").collect(),
      sessions: await ctx.db.query("authSessions").collect(),
      tokens: await ctx.db.query("authRefreshTokens").collect(),
      jobs: await ctx.db.query("claude_jobs").collect(),
    }));
    expect(left.user?.email).toBeUndefined();
    expect(left.user?.deleted_at).toBeTruthy();
    expect([left.accounts, left.sessions, left.tokens]).toEqual([[], [], []]);
    expect(left.jobs[0]).toMatchObject({ input: { removed: true } });
    expect(await call("server_account_remove", { p_user_id: user })).toEqual({ ok: false, code: "not_found" });
  });

  test("an account: whatever else holds the customer goes too, their colleagues keep theirs", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t, { email: "gone@example.test" });
    const ben = await newUser(t, { email: "ben@example.test" });
    const [id, benId] = [await idOf(t, user), await idOf(t, ben)];
    const now = new Date().toISOString();
    const link = (owner: typeof id, team: Id<"workspaces"> | null, key: string) => ({
      owner_id: owner, workspace_id: team, title: "Launch cut", token_nonce: "n".repeat(20), token_hash: key.padEnd(64, "0"), password_salt: null, password_hash: null,
      expires_at: null, revoked: false, allow_download: true, decision: "open" as const, decision_by: null, decision_note: null, decided_at: null,
      versions: [{ label: "Version 1", video_key: `reviews/${key}/v1-abcd1234.mp4`, render_ref: "r1", duration: 10, aspect: "9:16", fps: 30, bytes: 1, added_at: now }],
      pw_fail_count: 0, pw_fail_since: null, last_notified_at: null, created_at: now, updated_at: now,
    });
    const said = (l: Id<"review_links">, by: typeof id, name: string) => ({
      link_id: l, version: 0, frame: 1, fps: 30, x: null, y: null, drawing: null, body: "Too long", author_name: name, author_user_id: by, author_key_hash: null, mentions: [],
      parent_id: null, resolved: false, resolved_by: null, created_at: now,
    });
    const seat = (team: Id<"workspaces">, who: typeof id | null, email: string, role: "owner" | "editor") => ({
      workspace_id: team, user_id: who, email, role, status: who ? ("active" as const) : ("invited" as const), invite_hash: null, invite_expires: null, invited_by: benId, created_at: now, joined_at: now,
    });
    const theirs = await t.run(async (ctx) => {
      await ctx.db.insert("api_keys", { user_id: id, name: "Assistant", prefix: "era_1", hash: "a".repeat(64), created_at: now, last_used_at: null, revoked_at: null, legacy_id: null });
      await ctx.db.insert("projects", {
        ref: "ERA-GONE01", user_id: id, mode: "generate", title: "My divorce", prompt: "Tell my story", look_id: null, aspect: "9:16", duration_seconds: 30, brief: { a: 1 },
        files: [{ key: `uploads/${user}/one.mp4`, name: "me.mp4" }], credits: 0, credits_tenths: null, priority: false, status: "ready", delivery_url: "https://x.test/v", created_at: now, updated_at: now,
        deleted_at: null, legacy_id: null,
      });
      await ctx.db.insert("premium_shots", {
        user_id: id, tier: "premium", model: "m", prompt: "My kitchen at dawn", image_key: `uploads/${user}/still.png`, aspect: "9:16", duration_s: 5, audio: false, status: "succeeded",
        provider_request_id: null, status_url: "https://x.test/s", response_url: "https://x.test/r", credits_tenths: 10, cost_micro: 5, refunded: false, result_key: `results/${user}/shots/s.mp4`, result_bytes: 1,
        error: null, client_request_id: null, created_at: now, updated_at: now, finished_at: now,
      });
      await ctx.db.insert("epoch_jobs", {
        user_id: id, kind: "speech", status: "succeeded", epoch_job_id: null, source_job_id: null, voice_id: null, params: { text: "My own words" }, credits_tenths: 0, refunded: false,
        result: { file: { key: `results/${user}/speech.mp3` } }, error: null, progress: null, client_request_id: null, created_at: now, updated_at: now, finished_at: now, legacy_id: null,
      });
      await ctx.db.insert("orders", { session_id: "cs_1", user_id: id, product_id: "take", credits: 1, amount_total: 900, currency: "usd", email: "gone@example.test", created_at: now });
      await ctx.db.insert("auto_refill", {
        user_id: id, product_id: "take", customer_id: "cus_1", payment_method_id: "pm_1", active: true, charging_until: null, claim_key: null, failures: 0, last_error: null, last_charged_at: null, updated_at: now,
      });
      const alone = await ctx.db.insert("workspaces", { name: "Gone's team", owner_id: id, no_training: true, brand_kit: { name: "Gone" }, brand_rules: null, created_at: now, updated_at: now });
      await ctx.db.insert("workspace_members", { ...seat(alone, id, "gone@example.test", "owner") });
      const team = await ctx.db.insert("workspaces", { name: "Ben's team", owner_id: benId, no_training: true, brand_kit: null, brand_rules: null, created_at: now, updated_at: now });
      await ctx.db.insert("workspace_members", seat(team, benId, "ben@example.test", "owner"));
      await ctx.db.insert("workspace_members", seat(team, id, "gone@example.test", "editor"));
      await ctx.db.insert("workspace_activity", { workspace_id: team, actor_id: id, actor: "Gone Person", action: "added a version", target: "Launch cut", created_at: now });
      const own = await ctx.db.insert("review_links", link(id, null, `${user}/own`));
      await ctx.db.insert("review_comments", said(own, benId, "Ben"));
      const bens = await ctx.db.insert("review_links", link(benId, team, `${ben}/team`));
      await ctx.db.insert("review_comments", said(bens, id, "Gone Person"));
      return bens;
    });
    expect(await call("server_resolve_api_key", { p_hash: "a".repeat(64) })).toBe(user);

    const r = await call<{ ok: boolean; keys: string[] }>("server_account_remove", { p_user_id: user });
    expect(r.ok).toBe(true);
    expect(r.keys.sort()).toEqual([
      `results/${user}/shots/s.mp4`, `results/${user}/speech.mp3`, `reviews/${user}/own/v1-abcd1234.mp4`, `uploads/${user}/one.mp4`, `uploads/${user}/still.png`,
    ]);
    expect(await call("server_resolve_api_key", { p_hash: "a".repeat(64) })).toBeNull();
    const all = await t.run(async (ctx) => ({
      link: await ctx.db.get("review_links", theirs),
      links: await ctx.db.query("review_links").collect(),
      comments: await ctx.db.query("review_comments").collect(),
      seats: await ctx.db.query("workspace_members").collect(),
      teams: await ctx.db.query("workspaces").collect(),
      did: await ctx.db.query("workspace_activity").collect(),
      projects: await ctx.db.query("projects").collect(),
      shots: await ctx.db.query("premium_shots").collect(),
      voices: await ctx.db.query("epoch_jobs").collect(),
      orders: await ctx.db.query("orders").collect(),
      refills: await ctx.db.query("auto_refill").collect(),
      keys: await ctx.db.query("api_keys").collect(),
      users: await ctx.db.query("users").collect(),
    }));
    expect(all.links).toEqual([all.link]);
    expect(all.seats.map((s) => s.email)).toEqual(["ben@example.test"]);
    expect(all.teams.map((w) => w.name)).toEqual(["Ben's team"]);
    expect(all.did).toMatchObject([{ actor: "Deleted account", actor_id: null, action: "added a version" }]);
    expect(all.comments).toMatchObject([{ body: "Too long", author_name: "Deleted account", author_user_id: null }]);
    expect(all.shots).toMatchObject([{ cost_micro: 5, credits_tenths: 10, prompt: "", result_key: null }]); // what spending is counted from stays
    expect(all.orders).toMatchObject([{ amount_total: 900, email: null }]);
    expect([all.refills, all.keys]).toEqual([[], []]);
    // Nothing they wrote, uploaded or were called is left anywhere.
    expect(JSON.stringify(all)).not.toMatch(/gone@|Gone|divorce|Tell my story|kitchen|own words|me\.mp4|pm_1/);
  });

  test("a deleted account: refused while a voice or a shot is being made; an open page is signed out at once", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const id = await idOf(t, user);
    const now = new Date().toISOString();
    const work = await t.run((ctx) =>
      ctx.db.insert("epoch_jobs", {
        user_id: id, kind: "dub", status: "running", epoch_job_id: "e1", source_job_id: null, voice_id: null, params: {}, credits_tenths: 0, refunded: false, result: null, error: null,
        progress: null, client_request_id: null, created_at: now, updated_at: now, finished_at: null, legacy_id: null,
      }),
    );
    expect(await call("server_account_remove", { p_user_id: user })).toEqual({ ok: false, code: "in_progress" });
    await t.run((ctx) => ctx.db.patch("epoch_jobs", work, { status: "failed" }));
    const open = t.withIdentity({ subject: `${id}|session`, issuer: "https://test.convex.site" });
    expect(await open.query(api.account.profile, {})).toBeTruthy();
    expect(await call("server_account_remove", { p_user_id: user })).toMatchObject({ ok: true });
    expect(await open.query(api.account.profile, {})).toBeNull();
  });
});
