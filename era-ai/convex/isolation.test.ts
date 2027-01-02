import { describe, expect, test } from "vitest";
import { ceiling, fund, idOf, job, newUser, rpc, setup } from "./test.helpers";

/** SEC-03: a job, render or video is only readable by its owner or by the one-time token its sandbox holds. */
describe("customer isolation", () => {
  test("server_video_job_get answers only the job's owner", async () => {
    const t = setup();
    const call = rpc(t);
    const owner = await newUser(t);
    const stranger = await newUser(t);
    const uid = await idOf(t, owner);
    await t.run((ctx) => ctx.db.insert("credit_ledger", { user_id: uid, delta: 20, reason: "purchase", ref: null, note: null, created_at: new Date().toISOString(), legacy_id: null }));
    const a = await call("server_video_job_create", { p_user_id: owner, p_project_ref: "ERA-VID002", p_parent_job_id: null, p_kind: "generate", p_client_request_id: "iso-request-1",
      p_title: "V", p_prompt: "x", p_options: {}, p_references: [], p_credits: 8, p_active_limit: 2, p_aspect: "9:16", p_duration: 15 });
    expect((await call("server_video_job_get", { p_id: a.job.id, p_user_id: owner }))?.id).toBe(a.job.id);
    expect(await call("server_video_job_get", { p_id: a.job.id, p_user_id: stranger })).toBeNull();
    await expect(call("server_video_job_get", { p_id: a.job.id })).rejects.toThrow();
  });

  test("sandbox media needs the job's token: a missing token never matches a job without one", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 100);
    const user = await newUser(t);
    await fund(t, user, 20);
    const r = await call("server_claude_start_job", job(user, { p_input: { prompt: "Captions", media: { key: `uploads/${user}/d/clip.mp4` } } }));
    // A pending transcript whose token was never set (a half-written row) must not open to a call without a token.
    await t.run(async (ctx) => {
      const id = ctx.db.normalizeId("claude_jobs", r.job.id);
      if (id) await ctx.db.patch(id, { transcript_status: "pending", transcript_token_hash: null });
    });
    expect(await call("server_claude_transcript_media", { p_job_id: r.job.id })).toBeNull();
    expect(await call("server_claude_transcript_media", { p_job_id: r.job.id, p_token_hash: null })).toBeNull();
  });
});
