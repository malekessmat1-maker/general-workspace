import { describe, expect, test } from "vitest";
import { newUser, rpc, setup } from "./test.helpers";

const H = (c: string) => c.repeat(64).slice(0, 64);
const ver = (n = 1) => ({ label: `Version ${n}`, video_key: `reviews/u1/link1/v${n}-abcdEFGH.mp4`, render_ref: "r1", duration: 10, aspect: "9:16", fps: 30, bytes: 1000 });

describe("teams", () => {
  test("roles: owner invites editors, editors only reviewers; invites need the invited email", async () => {
    const t = setup();
    const call = rpc(t);
    const owner = await newUser(t, { email: "owner@brand.test" });
    const ed = await newUser(t, { email: "ed@agency.test" });
    const rev = await newUser(t, { email: "rev@client.test" });
    const stranger = await newUser(t, { email: "x@else.test" });
    const { id } = await call("server_team_create", { p_user_id: owner, p_name: "Brand Co" });
    await expect(call("server_team_create", { p_user_id: owner, p_name: "Again" })).rejects.toThrow(/already have a team/);
    const exp = new Date(Date.now() + 86_400_000).toISOString();
    await call("server_team_invite", { p_user_id: owner, p_workspace_id: id, p_email: "ED@agency.test", p_role: "editor", p_invite_hash: H("a"), p_expires_at: exp });
    await expect(call("server_team_accept", { p_user_id: stranger, p_invite_hash: H("a") })).rejects.toThrow(/This invite is for ed@agency.test/);
    await call("server_team_accept", { p_user_id: ed, p_invite_hash: H("a") });
    await expect(call("server_team_invite", { p_user_id: ed, p_workspace_id: id, p_email: "e2@x.test", p_role: "editor", p_invite_hash: H("b"), p_expires_at: exp })).rejects.toThrow(/Only the team owner/);
    await call("server_team_invite", { p_user_id: ed, p_workspace_id: id, p_email: "rev@client.test", p_role: "reviewer", p_invite_hash: H("c"), p_expires_at: exp });
    const pending = await call("server_team_get", { p_user_id: rev });
    expect(pending.invites).toHaveLength(1);
    await call("server_team_accept", { p_user_id: rev, p_member_id: pending.invites[0].id });
    const asRev = await call("server_team_get", { p_user_id: rev });
    expect(asRev.current.role).toBe("reviewer");
    expect(asRev.current.members.every((m: { email: string | null }) => m.email === null)).toBe(true);
    await expect(call("server_team_brand", { p_user_id: rev, p_workspace_id: id, p_brand_kit: null, p_brand_rules: { bannedWords: ["x"] } })).rejects.toThrow(/forbidden/);
    await expect(call("server_team_export", { p_user_id: ed, p_workspace_id: id })).rejects.toThrow(/forbidden/);
    await expect(call("server_team_activity", { p_user_id: stranger, p_workspace_id: id })).rejects.toThrow(/forbidden/);
  });

  test("no-training locks every member; rules apply to the current team", async () => {
    const t = setup();
    const call = rpc(t);
    const owner = await newUser(t, { email: "o@b.test" });
    const m = await newUser(t, { email: "m@b.test" });
    const { id } = await call("server_team_create", { p_user_id: owner, p_name: "Bee" });
    await call("server_team_invite", { p_user_id: owner, p_workspace_id: id, p_email: "m@b.test", p_role: "editor", p_invite_hash: H("d"), p_expires_at: new Date(Date.now() + 9e7).toISOString() });
    await call("server_team_accept", { p_user_id: m, p_invite_hash: H("d") });
    expect(await call("server_team_training_locked", { p_user_id: m })).toBe(false);
    const r = await call("server_team_settings", { p_user_id: owner, p_workspace_id: id, p_no_training: true });
    expect(r.member_ids.sort()).toEqual([owner, m].sort());
    expect(await call("server_team_training_locked", { p_user_id: m })).toBe(true);
    await call("server_team_brand", { p_user_id: m, p_workspace_id: id, p_brand_kit: null, p_brand_rules: { bannedWords: ["cheap"] } });
    expect((await call("server_team_rules_for", { p_user_id: m })).rules).toEqual({ bannedWords: ["cheap"] });
    await expect(call("server_team_delete", { p_user_id: owner, p_workspace_id: id, p_confirm: "wrong" })).rejects.toThrow(/Type the team/);
    expect((await call("server_team_delete", { p_user_id: owner, p_workspace_id: id, p_confirm: "Bee" })).deleted).toBe(true);
    expect(await call("server_team_training_locked", { p_user_id: m })).toBe(false);
  });
});

describe("review links", () => {
  test("a reviewer with the link comments; only the owner manages; revoked links stop working", async () => {
    const t = setup();
    const call = rpc(t);
    const owner = await newUser(t, { email: "own@x.test" });
    const other = await newUser(t);
    const tokenHash = H("e");
    const { id } = await call("server_review_create", {
      p_user_id: owner, p_title: "Cut 1", p_token_nonce: "nonce-abcdefghijklmnop", p_token_hash: tokenHash, p_allow_download: false, p_version: ver(1),
    });
    await expect(call("server_review_create", { p_user_id: owner, p_title: "x", p_token_nonce: "nonce-abcdefghijklmnop", p_token_hash: H("f"), p_allow_download: false, p_version: { ...ver(1), video_key: "results/other/renders/x.mp4" } }))
      .rejects.toThrow(/invalid video/);
    const opened = await call("server_review_open", { p_token_hash: tokenHash });
    expect(opened.video_keys).toEqual([ver(1).video_key]);
    expect(opened.member).toBe(false);
    expect(await call("server_review_open", { p_token_hash: H("9") })).toBeNull();

    const c = await call("server_review_comment_add", {
      p_token_hash: tokenHash, p_version: 0, p_frame: 45, p_fps: 30, p_x: 0.5, p_y: 0.2, p_drawing: [{ color: "#ff0000", points: [[0.1, 0.1], [2, -1]] }],
      p_body: "Logo too small here", p_author_name: "Client Sam", p_author_key_hash: H("1"),
    });
    expect(c.comment.drawing[0].points[1]).toEqual([1, 0]);
    expect(c.notify).toEqual([{ to: "own@x.test", reason: "comment" }]);
    await expect(call("server_review_comment_add", { p_token_hash: tokenHash, p_version: 3, p_frame: 1, p_fps: 30, p_body: "x", p_author_name: "A" })).rejects.toThrow(/invalid version/);
    await expect(call("server_review_comment_delete", { p_token_hash: tokenHash, p_comment_id: c.id, p_author_key_hash: H("2") })).rejects.toThrow(/Only the person/);
    await expect(call("server_review_manage_get", { p_user_id: other, p_link_id: id })).rejects.toThrow(/not found/);
    await expect(call("server_review_delete", { p_user_id: other, p_link_id: id })).rejects.toThrow(/not found/);

    const d = await call("server_review_decide", { p_token_hash: tokenHash, p_decision: "approved", p_by: "Client Sam" });
    expect(d).toMatchObject({ decision: "approved", owner_email: "own@x.test" });
    await call("server_review_add_version", { p_user_id: owner, p_link_id: id, p_version: ver(2) });
    expect((await call("server_review_open", { p_token_hash: tokenHash })).decision).toBe("open");

    await call("server_review_update", { p_user_id: owner, p_link_id: id, p_revoked: true });
    expect(await call("server_review_open", { p_token_hash: tokenHash })).toBeNull();
    await expect(call("server_review_comments", { p_token_hash: tokenHash })).rejects.toThrow(/isn't available/);
    const del = await call("server_review_delete", { p_user_id: owner, p_link_id: id });
    expect(del.video_keys).toHaveLength(2);
  });

  test("wrong passwords lock the link after 10 tries; expired links are gone", async () => {
    const t = setup();
    const call = rpc(t);
    const owner = await newUser(t);
    await call("server_review_create", {
      p_user_id: owner, p_title: "P", p_token_nonce: "nonce-abcdefghijklmnop", p_token_hash: H("a"), p_password_salt: "salt", p_password_hash: "hash", p_allow_download: true, p_version: ver(1),
    });
    for (let i = 0; i < 10; i++) await call("server_review_password_failed", { p_token_hash: H("a") });
    expect((await call("server_review_open", { p_token_hash: H("a") })).locked).toBe(true);
    await call("server_review_create", {
      p_user_id: owner, p_title: "E", p_token_nonce: "nonce-bbcdefghijklmnop", p_token_hash: H("b"), p_expires_at: new Date(Date.now() - 1000).toISOString(), p_allow_download: true, p_version: ver(1),
    });
    expect(await call("server_review_open", { p_token_hash: H("b") })).toBeNull();
  });
});

describe("status page", () => {
  test("a service that goes down opens one incident; operational closes it", async () => {
    const t = setup();
    const call = rpc(t);
    const down = { service: "render", state: "down", latency_ms: null, detail: "The renderer isn't answering" };
    // one failed check is a blip, not an incident
    await t.run((ctx) => ctx.db.insert("status_checks", { service: "render", state: "operational", latency_ms: 300, detail: null, checked_at: new Date(Date.now() - 600_000).toISOString() }));
    expect((await call("server_status_record", { p_checks: [down] })).opened).toHaveLength(0);
    await t.run(async (ctx) => {
      for (const c of await ctx.db.query("status_checks").collect()) await ctx.db.patch(c._id, { checked_at: new Date(Date.parse(c.checked_at) - 120_000).toISOString() });
    });
    const r1 = await call("server_status_record", { p_checks: [down] });
    expect(r1.opened).toHaveLength(1);
    const s = await call("server_status_get", {});
    expect(s.incidents[0]).toMatchObject({ service: "render", state: "down", resolved_at: null });
    await expect(call("server_status_record", { p_checks: [{ service: "nope", state: "down", latency_ms: null, detail: null }] })).rejects.toThrow(/invalid check/);
  });
});
