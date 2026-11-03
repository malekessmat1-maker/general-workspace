import { describe, expect, test } from "vitest";
import { ceiling, EST, fund, job, newUser, OPUS, rpc, setup, SONNET } from "./test.helpers";

const wallet = (t: ReturnType<typeof setup>, user: string) => rpc(t)<{ balance_tenths: number; plan_tenths: number; exports_today: number }>("server_claude_wallet", { p_user_id: user });

describe("credits: reserve, charge, refund", () => {
  test("an export charges 1 credit and reserves its worst case; finishing replaces the reservation with the real cost", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 25);
    const r = await call("server_claude_start_job", job(user, { p_est: EST(0.4) }));
    expect(r.ok).toBe(true);
    expect(r.job.status).toBe("running");
    expect(r.job.credits_tenths).toBe(10);
    expect(r.balance_tenths).toBe(15);
    let gov = await call("server_claude_governor");
    expect(gov.reserved_usd).toBe(0.4);
    expect(gov.month_spend_usd).toBe(0);
    const done = await call("server_claude_finish_job", { p_job_id: r.job.id, p_ok: true, p_model: SONNET, p_input_tokens: 10, p_output_tokens: 5, p_cost_usd: 0.123456 });
    expect(done.job.status).toBe("succeeded");
    expect(done.job.cost_usd).toBe(0.123456);
    gov = await call("server_claude_governor");
    expect(gov.reserved_usd).toBe(0);
    expect(gov.month_spend_usd).toBe(0.123456);
    // finishing again changes nothing
    const again = await call("server_claude_finish_job", { p_job_id: r.job.id, p_ok: false, p_cost_usd: 1 });
    expect(again.already).toBe(true);
    expect((await call("server_claude_governor")).month_spend_usd).toBe(0.123456);
    expect((await wallet(t, user)).balance_tenths).toBe(15);
  });

  test("a failed job refunds its credits exactly once", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 15);
    const r = await call("server_claude_start_job", job(user, { p_model: OPUS, p_kind: "full_motion" }));
    expect(r.job.credits_tenths).toBe(15);
    expect(r.balance_tenths).toBe(0);
    await call("server_claude_finish_job", { p_job_id: r.job.id, p_ok: false, p_cost_usd: 0.05, p_error: "boom" });
    await call("server_claude_finish_job", { p_job_id: r.job.id, p_ok: false, p_cost_usd: 0.05, p_error: "boom" });
    expect((await wallet(t, user)).balance_tenths).toBe(15);
    const history = await call<{ entry: string; delta_tenths: number }[]>("server_claude_history", { p_user_id: user, p_limit: 10 });
    expect(history.map((h) => h.entry)).toEqual(["refund", "charge", "adjust"]);
  });

  test("not enough credits is refused and nothing is written", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 9);
    const r = await call("server_claude_start_job", job(user));
    expect(r).toMatchObject({ ok: false, code: "insufficient_credits", needed_tenths: 10, balance_tenths: 9 });
    expect((await call("server_claude_governor")).reserved_usd).toBe(0);
    expect(await call("server_claude_chats", { p_user_id: user })).toEqual([]);
  });

  test("the same Idempotency-Key returns the same job and charges once, even while blocked by demand", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 30);
    const a = await call("server_claude_start_job", job(user, { p_client_request_id: "req_same_key_1" }));
    const b = await call("server_claude_start_job", job(user, { p_client_request_id: "req_same_key_1" }));
    expect(b.duplicate).toBe(true);
    expect(b.job.id).toBe(a.job.id);
    expect(b.balance_tenths).toBe(20);
    expect((await wallet(t, user)).balance_tenths).toBe(20);
    await expect(call("server_claude_start_job", job(user, { p_client_request_id: "bad key!" }))).rejects.toThrow(/invalid request id/);
  });

  test("revisions: two free per export, then 0.5 credit; never on the top model", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await ceiling(t, 100);
    await fund(t, user, 20);
    const ex = (await call("server_claude_start_job", job(user))).job;
    const rev = () => call("server_claude_start_job", job(user, { p_job_type: "revision", p_parent_job_id: ex.id }));
    expect(await rev()).toMatchObject({ ok: false, code: "invalid_parent" }); // export not finished
    await call("server_claude_finish_job", { p_job_id: ex.id, p_ok: true, p_cost_usd: 0.01 });
    expect((await rev()).job.credits_tenths).toBe(0);
    expect((await rev()).job.credits_tenths).toBe(0);
    expect((await rev()).job.credits_tenths).toBe(5);
    await expect(call("server_claude_start_job", job(user, { p_job_type: "revision", p_parent_job_id: ex.id, p_model: OPUS }))).rejects.toThrow(/revisions run on/);
    const thread = await call("server_claude_thread", { p_user_id: user, p_export_id: ex.id });
    expect(thread).toHaveLength(4);
  });

  test("plan grants once per payment; renewals expire unused plan credits; revocation reports the spent part", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const g = await call("server_claude_grant_plan", { p_user_id: user, p_plan: "take", p_payment_ref: "in_1", p_actor: "system:billing" });
    expect(g).toMatchObject({ ok: true, granted_tenths: 100, balance_tenths: 100 });
    expect((await call("server_claude_grant_plan", { p_user_id: user, p_plan: "take", p_payment_ref: "in_1", p_actor: "system:billing" })).duplicate).toBe(true);
    await fund(t, user, 7); // adjustments never expire
    const renewal = await call("server_claude_grant_plan", { p_user_id: user, p_plan: "scene", p_payment_ref: "in_2", p_actor: "system:billing", p_kind: "renewal" });
    expect(renewal).toMatchObject({ expired_tenths: 100, granted_tenths: 240, balance_tenths: 247 });
    const up = await call("server_claude_grant_plan", { p_user_id: user, p_plan: "sequence", p_payment_ref: "in_3", p_actor: "system:billing", p_kind: "upgrade", p_from_plan: "scene" });
    expect(up.granted_tenths).toBe(400);
    await ceiling(t, 100);
    // spend most of it, then refund in_3 (400 granted)
    await call("server_claude_admin_adjust", { p_user_id: user, p_delta_tenths: -500, p_actor: "ops", p_reason: "test spend" });
    const rev = await call("server_claude_revoke_payment", { p_payment_ref: "in_3", p_actor: "system:billing", p_reason: "refunded" });
    expect(rev).toMatchObject({ revoked_tenths: 147, shortfall_tenths: 253, balance_tenths: 0 });
    expect((await call("server_claude_revoke_payment", { p_payment_ref: "in_3", p_actor: "system:billing", p_reason: "refunded" })).duplicate).toBe(true);
  });

  test("studio projects and Epoch jobs charge the same wallet; a failed Epoch job is refunded once", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await fund(t, user, 40);
    const p = await call("server_create_project", { p_user_id: user, p_ref: "ERA-TEST01", p_mode: "edit", p_title: "T", p_prompt: "P", p_aspect: "9:16", p_duration: 30, p_credits: 15 });
    expect(p).toMatchObject({ ok: true, charged_tenths: 15, balance_tenths: 25 });
    await expect(call("server_create_project", { p_user_id: user, p_ref: "ERA-TEST01", p_mode: "edit", p_title: "T", p_prompt: "P", p_aspect: "9:16", p_duration: 30, p_credits: 1 })).rejects.toThrow();
    const e = await call("server_epoch_gen_start", { p_user_id: user, p_kind: "dub", p_credits: 20, p_params: {}, p_client_request_id: "epoch_req_01" });
    expect(e).toMatchObject({ ok: true, balance_tenths: 5 });
    expect((await call("server_epoch_gen_start", { p_user_id: user, p_kind: "dub", p_credits: 20, p_params: {}, p_client_request_id: "epoch_req_01" })).duplicate).toBe(true);
    await call("server_epoch_gen_submitted", { p_id: e.job.id, p_epoch_job_id: "ep_1" });
    await call("server_epoch_gen_finish", { p_id: e.job.id, p_status: "failed", p_error: "nope" });
    await call("server_epoch_gen_finish", { p_id: e.job.id, p_status: "failed", p_error: "nope" });
    expect((await wallet(t, user)).balance_tenths).toBe(25);
    const unlimited = await newUser(t, { unlimited: true });
    expect((await call("server_create_project", { p_user_id: unlimited, p_ref: "ERA-TEST02", p_mode: "edit", p_title: "T", p_prompt: "P", p_aspect: "9:16", p_duration: 30, p_credits: 15 })).charged_tenths).toBe(0);
  });
});
