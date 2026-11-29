import { afterEach, describe, expect, test, vi } from "vitest";
import { ceiling, fund, idOf, job, newUser, rpc, setup, type T } from "./test.helpers";

afterEach(() => vi.useRealTimers());
const HASH = "a".repeat(64);
const OTHER = "b".repeat(64);

async function finishedExport(t: T, user: string, input: Record<string, unknown> = { prompt: "Captions", media: { key: `uploads/${user}/d/clip.mp4` } }) {
  const call = rpc(t);
  const r = await call("server_claude_start_job", job(user, { p_input: input }));
  return r.job;
}

describe("Claude job lifecycle", () => {
  test("transcript: begin once, the sandbox reads its footage with the token, the result joins the input, the token works once", async () => {
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 100);
    const user = await newUser(t);
    await fund(t, user, 20);
    const ex = await finishedExport(t, user);
    await expect(call("server_claude_transcript_begin", { p_job_id: ex.id, p_token_hash: "short" })).rejects.toThrow(/token hash/);
    expect(await call("server_claude_transcript_begin", { p_job_id: ex.id, p_token_hash: HASH })).toEqual({ ok: true });
    expect(await call("server_claude_transcript_begin", { p_job_id: ex.id, p_token_hash: HASH })).toEqual({ ok: false, code: "already_started" });
    expect(await call("server_claude_transcript_media", { p_job_id: ex.id, p_token_hash: OTHER })).toBeNull();
    expect(await call("server_claude_transcript_media", { p_job_id: ex.id, p_token_hash: HASH })).toEqual({ user_id: user, key: `uploads/${user}/d/clip.mp4` });
    await call("server_claude_transcript_sandbox", { p_job_id: ex.id, p_sandbox: "sbx_123" });
    const done = await call("server_claude_transcript_finish", { p_job_id: ex.id, p_token_hash: HASH, p_transcript: { language: "ar", model: "medium", words: [] }, p_text: "مرحبا" });
    expect(done).toMatchObject({ ok: true, sandbox: "sbx_123", job: { transcript_status: "done", transcript_language: "ar", transcript_model: "medium" } });
    expect(done.job.input.transcript).toBe("مرحبا");
    expect(await call("server_claude_transcript_finish", { p_job_id: ex.id, p_token_hash: HASH, p_transcript: {}, p_text: "x" })).toEqual({ ok: false, code: "not_found" });
    await call("server_claude_set_previews", { p_job_id: ex.id, p_previews: [{ t: 1.5, key: "a" }, { t: 4, key: "b" }] });
    expect((await call("server_claude_job", { p_job_id: ex.id })).preview_times).toEqual([1.5, 4]);
    expect((await call("server_claude_job_transcript", { p_job_id: ex.id, p_user_id: user })).language).toBe("ar");
    const stranger = await newUser(t);
    expect(await call("server_claude_job_transcript", { p_job_id: ex.id, p_user_id: stranger })).toBeNull();
    expect(await call("server_claude_job", { p_job_id: ex.id, p_user_id: stranger })).toBeNull();
  });

  test("render: one per plan, retries on the same row, limits, finish once, sweep expires and fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-05T10:00:00Z"));
    const t = setup();
    const call = rpc(t);
    await ceiling(t, 100);
    const user = await newUser(t);
    await fund(t, user, 50);
    const ex = await finishedExport(t, user);
    const begin = (o: Record<string, unknown> = {}) =>
      call("server_claude_render_begin", { p_user_id: user, p_plan_job_id: ex.id, p_export_id: ex.id, p_media_key: `uploads/${user}/d/clip.mp4`, p_aspect: "9:16", p_spec: { w: 1 }, p_token_hash: HASH, ...o });
    expect(await begin()).toMatchObject({ ok: false, code: "not_ready" });
    await call("server_claude_finish_job", { p_job_id: ex.id, p_ok: true, p_output: "{}", p_cost_usd: 0.01 });
    await expect(begin({ p_media_key: "uploads/someone-else/x.mp4" })).rejects.toThrow(/invalid media key/);
    // Regression for part-C finding C-2: a ".." segment used to pass the bare `startsWith` ownership
    // check while still resolving (once requested) to someone else's object.
    await expect(begin({ p_media_key: `uploads/${user}/../someone-else/x.mp4` })).rejects.toThrow(/invalid media key/);
    const first = await begin();
    expect(first).toMatchObject({ ok: true, started: true, render: { status: "queued", attempt: 1 } });
    expect(await begin()).toMatchObject({ ok: true, started: false });
    const id = first.render.id;
    expect(await call("server_claude_render_progress", { p_render_id: id, p_token_hash: OTHER, p_progress: 0.5 })).toBe(false);
    expect(await call("server_claude_render_progress", { p_render_id: id, p_token_hash: HASH, p_progress: 0.5 })).toBe(true);
    await call("server_claude_render_progress", { p_render_id: id, p_token_hash: HASH, p_progress: 0.2 }); // never backwards
    expect((await call("server_claude_render_get", { p_render_id: id })).progress).toBe(0.5);
    await expect(call("server_claude_render_finish", { p_render_id: id, p_token_hash: HASH, p_ok: true, p_output_key: `results/${user}/renders/other-1.mp4` })).rejects.toThrow(/invalid output key/);
    const fin = await call("server_claude_render_finish", { p_render_id: id, p_token_hash: HASH, p_ok: true, p_output_key: `results/${user}/renders/${id}-1.mp4`, p_output_bytes: 10, p_duration: 3.5 });
    expect(fin.render).toMatchObject({ status: "done", progress: 1 });
    expect(fin.render.expires_at.slice(0, 19)).toBe("2026-11-06T10:00:00"); // 24 hours after it finished
    expect(await call("server_claude_render_finish", { p_render_id: id, p_token_hash: HASH, p_ok: true })).toEqual({ ok: false, code: "not_found" });
    vi.setSystemTime(new Date("2026-11-06T10:00:01Z"));
    const sweep = await call("server_claude_render_sweep");
    expect(sweep.expired).toEqual([{ id, key: `results/${user}/renders/${id}-1.mp4` }]);
    const again = await begin();
    expect(again.render).toMatchObject({ id, attempt: 2, status: "queued" });
    vi.setSystemTime(new Date("2026-11-06T10:11:00Z"));
    expect((await call("server_claude_render_sweep")).stuck).toEqual([{ id, sandbox: null }]);
    expect((await call("server_claude_render_for_job", { p_plan_job_id: ex.id, p_user_id: user })).status).toBe("failed");
  });
});

describe("billing operations: reserve → submit → settle", () => {
  async function plan(t: T, user: string, gen = 100) {
    const call = rpc(t);
    await call("server_billing_upsert_subscription", {
      p_provider: "acme", p_subscription_ref: `sub_${user.slice(-6)}`, p_user_id: user, p_customer_ref: null, p_price_ref: "price_x", p_plan_id: "take", p_status: "active",
      p_current_period_end: "2026-12-01T00:00:00Z", p_cancel_at_period_end: false, p_ended_at: null, p_payment_method_status: "present", p_provider_updated_at: "2026-11-01T00:00:00Z",
    });
    return call("server_billing_apply_payment", {
      p_provider: "acme", p_payment_ref: `in_${user.slice(-6)}`, p_subscription_ref: `sub_${user.slice(-6)}`, p_user_id: user, p_kind: "initial",
      p_plan: { id: "take", generation: gen, export: 20, generation_rollover: 0, export_rollover: 0 }, p_amount_cents: 2000, p_currency: "usd", p_paid_at: "2026-11-01T00:00:00Z", p_actor: "test",
    });
  }
  const open = (call: ReturnType<typeof rpc>, user: string, o: Record<string, unknown> = {}) =>
    call("server_billing_open_operation", {
      p_user_id: user, p_client_request_id: "op-request-1", p_project_ref: null, p_parent_operation_id: null, p_kind: "generate", p_provider: "acme",
      p_cost_control: "provider_cap", p_max_generation: 30, p_max_export: 5, p_request: {}, p_actor: "test", ...o,
    });

  test("blocked by default, then reserve, one active job, submit, usage, settle releases the rest; the ledger re-derives every balance", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    expect((await plan(t, user)).granted).toEqual({ generation: 100, export: 20 });
    expect(await open(call, user)).toMatchObject({ ok: false, code: "submissions_blocked" });
    await call("server_billing_admin_set_controls", { p_blocked: false, p_reason: "open for testing", p_actor: "ops" });
    const op = (await open(call, user)).operation;
    expect(op.reservations).toEqual([
      { unit: "export", amount: 5, consumed: 0, released: 0, status: "held" },
      { unit: "generation", amount: 30, consumed: 0, released: 0, status: "held" },
    ]);
    expect((await open(call, user)).duplicate).toBe(true);
    expect(await open(call, user, { p_client_request_id: "op-request-2" })).toMatchObject({ ok: false, code: "active_job" });
    let s = await call("server_billing_summary", { p_user_id: user });
    expect(s.generation).toEqual({ remaining: 100, reserved: 30, available: 70, shortfall: 0 });
    expect((await call("server_billing_begin_submit", { p_operation_id: op.id, p_actor: "test" })).operation.state).toBe("submitting");
    expect((await call("server_billing_submission_outcome", { p_operation_id: op.id, p_outcome: "accepted", p_provider_job_id: "pj_1", p_actor: "test" })).operation.state).toBe("running");
    await call("server_billing_record_usage", { p_operation_id: op.id, p_unit: "generation", p_mode: "cumulative", p_source: "acme", p_source_ref: "pj_1", p_quantity: 12, p_final: false, p_actor: "test" });
    expect((await call("server_billing_record_usage", { p_operation_id: op.id, p_unit: "generation", p_mode: "cumulative", p_source: "acme", p_source_ref: "pj_1", p_quantity: 12, p_final: false, p_actor: "test" })).duplicate).toBe(true);
    await call("server_billing_record_usage", { p_operation_id: op.id, p_unit: "generation", p_mode: "cumulative", p_source: "acme", p_source_ref: "pj_1", p_quantity: 21, p_final: true, p_actor: "test" });
    await call("server_billing_record_usage", { p_operation_id: op.id, p_unit: "export", p_mode: "incremental", p_source: "acme", p_source_ref: "e1", p_quantity: 2, p_final: true, p_actor: "test" });
    expect((await call("server_billing_settle", { p_operation_id: op.id, p_actor: "test" })).code).toBe("not_terminal");
    await call("server_billing_set_terminal", { p_operation_id: op.id, p_status: "completed", p_result: { url: "x" }, p_actor: "test" });
    const settled = await call("server_billing_settle", { p_operation_id: op.id, p_actor: "test" });
    expect(settled.settlement).toEqual({ generation: { reserved: 30, used: 21, released: 9, excess: 0 }, export: { reserved: 5, used: 2, released: 3, excess: 0 } });
    s = await call("server_billing_summary", { p_user_id: user });
    expect(s.generation).toEqual({ remaining: 79, reserved: 0, available: 79, shortfall: 0 });
    expect(s.export).toEqual({ remaining: 18, reserved: 0, available: 18, shortfall: 0 });
    expect(await call("server_billing_check_invariants")).toEqual([]);
    expect((await call("server_billing_settle", { p_operation_id: op.id, p_actor: "test" })).duplicate).toBe(true);
  });

  test("usage above the reservation is a cap breach: shortfall, freeze, everyone blocked; conflicting reports settle nothing", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await plan(t, user);
    await call("server_billing_admin_set_controls", { p_blocked: false, p_reason: "open for testing", p_actor: "ops" });
    const op = (await open(call, user)).operation;
    await call("server_billing_begin_submit", { p_operation_id: op.id, p_actor: "test" });
    await call("server_billing_submission_outcome", { p_operation_id: op.id, p_outcome: "accepted", p_provider_job_id: "pj_2", p_actor: "test" });
    await call("server_billing_record_usage", { p_operation_id: op.id, p_unit: "generation", p_mode: "cumulative", p_source: "acme", p_source_ref: "pj_2", p_quantity: 40, p_final: true, p_actor: "test" });
    expect((await call("server_billing_record_usage", { p_operation_id: op.id, p_unit: "generation", p_mode: "cumulative", p_source: "acme", p_source_ref: "pj_2", p_quantity: 35, p_final: true, p_actor: "test" })).problem).toBe("a running total went down");
    await call("server_billing_set_terminal", { p_operation_id: op.id, p_status: "completed", p_actor: "test" });
    expect((await call("server_billing_settle", { p_operation_id: op.id, p_actor: "test" })).code).toBe("conflicting_usage");
    // an operator checks the provider and enters the real figures: 40 generation used, 0 export
    const manual = await call("server_billing_admin_settle_manual", { p_operation_id: op.id, p_generation: 40, p_export: 0, p_actor: "ops", p_reason: "checked the provider" });
    expect(manual.cap_breach).toBe(true);
    const s = await call("server_billing_summary", { p_user_id: user });
    expect(s).toMatchObject({ frozen: true, submissions_blocked: true });
    expect(s.generation.shortfall).toBe(10);
    expect(await call("server_billing_admin_unfreeze", { p_user_id: user, p_actor: "ops", p_reason: "not yet" })).toEqual({ ok: false, code: "shortfall_open" });
    expect(await call("server_billing_check_invariants")).toEqual([]);
  });

  test("a refund revokes unused credits, stops the work it funds and records what was spent", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    await plan(t, user);
    await call("server_billing_admin_set_controls", { p_blocked: false, p_reason: "open for testing", p_actor: "ops" });
    const op = (await open(call, user)).operation;
    const r = await call("server_billing_reverse_payment", { p_provider: "acme", p_payment_ref: `in_${user.slice(-6)}`, p_kind: "refund", p_refunded_cents: null, p_actor: "system", p_reason: "customer refund" });
    expect(r).toMatchObject({ ok: true, revoked: { generation: 70, export: 15 }, shortfall: { generation: 0, export: 0 } });
    expect(r.stopping).toEqual([{ operation_id: op.id, state: "released" }]);
    const s = await call("server_billing_summary", { p_user_id: user });
    expect(s.generation.remaining).toBe(0);
    expect((await call("server_billing_reverse_payment", { p_provider: "acme", p_payment_ref: `in_${user.slice(-6)}`, p_kind: "refund", p_actor: "system", p_reason: "again" })).duplicate).toBe(true);
    expect(await call("server_billing_check_invariants")).toEqual([]);
  });
});

describe("video jobs and Kashier renewals", () => {
  test("video job: dedupe, compare-and-set transitions keep the project in step, refund once", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const uid = await idOf(t, user);
    await t.run((ctx) => ctx.db.insert("credit_ledger", { user_id: uid, delta: 20, reason: "purchase", ref: null, note: null, created_at: new Date().toISOString(), legacy_id: null }));
    const args = { p_user_id: user, p_project_ref: "ERA-VID001", p_parent_job_id: null, p_kind: "generate", p_client_request_id: "video-req-1", p_title: "V", p_prompt: "make it",
      p_options: {}, p_references: [], p_credits: 8, p_active_limit: 2, p_aspect: "9:16", p_duration: 15 };
    const a = await call("server_video_job_create", args);
    expect(a.job).toMatchObject({ version: 1, status: "waiting", credits: 8 });
    expect((await call("server_video_job_create", args)).duplicate).toBe(true);
    expect(await call("server_video_job_transition", { p_id: a.job.id, p_from: ["queued"], p_patch: { status: "failed" } })).toBeNull();
    const moved = await call("server_video_job_transition", { p_id: a.job.id, p_from: ["waiting"], p_patch: { status: "failed", failure: "provider_error", providerJobId: "vp_1", provider: "vp" } });
    expect(moved).toMatchObject({ status: "failed", provider: "vp", provider_job_id: "vp_1" });
    expect((await call("server_video_job_by_provider", { p_provider: "vp", p_provider_job_id: "vp_1" })).id).toBe(a.job.id);
    await call("server_video_job_refund", { p_id: a.job.id });
    await call("server_video_job_refund", { p_id: a.job.id });
    const proj = await t.run((ctx) => ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", "ERA-VID001")).unique());
    expect(proj?.status).toBe("cancelled");
    const ledger = await t.run((ctx) => ctx.db.query("credit_ledger").collect());
    expect(ledger.reduce((s, r) => s + r.delta, 0)).toBe(20);
    expect(await call("server_video_webhook_seen", { p_event_id: "e1" })).toBe(true);
    expect(await call("server_video_webhook_seen", { p_event_id: "e1" })).toBe(false);
  });

  test("Kashier renewals: one open attempt per period, a final state never changes back", async () => {
    const t = setup();
    const call = rpc(t);
    const user = await newUser(t);
    const ref = "ksub_abcdefghijklmnop";
    await call("server_billing_kashier_card_save", { p_subscription_ref: ref, p_user_id: user, p_customer_reference: "c1", p_card_token: "tok", p_agreement_id: "ag", p_masked_card: "4111" });
    const other = await newUser(t);
    await expect(call("server_billing_kashier_card_save", { p_subscription_ref: ref, p_user_id: other, p_customer_reference: "c1" })).rejects.toThrow(/another account/);
    const period = "2026-12-01T00:00:00.000Z";
    expect(await call("server_billing_kashier_renewal_begin", { p_order_id: "era-r-aaaaaaaa1", p_subscription_ref: ref, p_period_end: period, p_attempt: 1, p_amount_cents: 2000 })).toEqual({ ok: true });
    expect(await call("server_billing_kashier_renewal_begin", { p_order_id: "era-r-aaaaaaaa2", p_subscription_ref: ref, p_period_end: period, p_attempt: 2, p_amount_cents: 2000 })).toEqual({ ok: false, code: "attempt_open_or_paid" });
    expect(await call("server_billing_kashier_open_attempt", { p_subscription_ref: ref, p_period_end: period })).toBe("era-r-aaaaaaaa1");
    expect((await call("server_billing_kashier_renewal_finish", { p_order_id: "era-r-aaaaaaaa1", p_state: "failed", p_detail: "declined" })).changed).toBe(true);
    expect((await call("server_billing_kashier_renewal_finish", { p_order_id: "era-r-aaaaaaaa1", p_state: "paid", p_detail: "late" })).changed).toBe(false);
    expect((await call("server_billing_kashier_renewal_begin", { p_order_id: "era-r-aaaaaaaa2", p_subscription_ref: ref, p_period_end: period, p_attempt: 2, p_amount_cents: 2000 })).ok).toBe(true);
    await call("server_billing_kashier_renewal_finish", { p_order_id: "era-r-aaaaaaaa2", p_state: "paid", p_detail: "ok" });
    expect(await call("server_billing_kashier_renewal_begin", { p_order_id: "era-r-aaaaaaaa3", p_subscription_ref: ref, p_period_end: period, p_attempt: 3, p_amount_cents: 2000 })).toEqual({ ok: false, code: "attempt_open_or_paid" });
  });
});
