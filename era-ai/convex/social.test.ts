import { describe, expect, test } from "vitest";
import { newUser, rpc, setup } from "./test.helpers";

describe("social accounts", () => {
  test("tokens stay sealed and out of the list; reconnect keeps the refresh token; disconnect deletes", async () => {
    const t = setup();
    const call = rpc(t);
    const u = await newUser(t, { email: "c@creator.test" });
    const other = await newUser(t, { email: "o@else.test" });
    await call("server_social_save", { p_user_id: u, p_platform: "youtube", p_account_id: "UCabc", p_account_name: "My Channel", p_avatar_url: "https://img/a.jpg", p_scopes: ["s"], p_access_sealed: "v1.A", p_refresh_sealed: "v1.R", p_expires_at: null });
    const list = await call("server_social_list", { p_user_id: u });
    expect(list.accounts).toHaveLength(1);
    expect(JSON.stringify(list)).not.toMatch(/v1\./);
    expect((await call("server_social_list", { p_user_id: other })).accounts).toHaveLength(0);
    await call("server_social_save", { p_user_id: u, p_platform: "youtube", p_account_id: "UCabc", p_account_name: "My Channel", p_scopes: ["s"], p_access_sealed: "v1.B", p_refresh_sealed: null, p_expires_at: null });
    const tok = await call("server_social_tokens", { p_user_id: u, p_platform: "youtube" });
    expect([tok.access_sealed, tok.refresh_sealed]).toEqual(["v1.B", "v1.R"]);
    expect(await call("server_social_tokens", { p_user_id: other, p_platform: "youtube" })).toBeNull();
    await call("server_social_delete", { p_user_id: u, p_platform: "youtube" });
    expect(await call("server_social_tokens", { p_user_id: u, p_platform: "youtube" })).toBeNull();
  });

  test("due posts are claimed once, only when their time has come", async () => {
    const t = setup();
    const call = rpc(t);
    const u = await newUser(t, { email: "s@creator.test" });
    const base = { p_user_id: u, p_platform: "tiktok", p_render_id: "r1", p_title: "T", p_caption: "C", p_privacy: "SELF_ONLY", p_status: "scheduled" };
    await call("server_social_post_create", { ...base, p_publish_at: new Date(Date.now() - 60_000).toISOString() });
    await call("server_social_post_create", { ...base, p_publish_at: new Date(Date.now() + 3_600_000).toISOString() });
    const first = await call("server_social_due", {});
    expect(first).toHaveLength(1);
    expect(await call("server_social_due", {})).toHaveLength(0);
    await call("server_social_post_update", { p_post_id: first[0].id, p_status: "sent", p_remote_id: "pub1" });
    const posts = (await call("server_social_list", { p_user_id: u })).posts;
    expect(posts.map((p: { status: string }) => p.status).sort()).toEqual(["scheduled", "sent"]);
  });
});
