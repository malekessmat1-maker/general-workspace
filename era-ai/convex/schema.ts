import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v, type Validator } from "convex/values";

/**
 * Era AI on Convex: one table per Postgres table that holds app data (supabase/migrations/*.sql plus the
 * pre-migration base tables profiles, projects, orders, api_keys, credit_ledger, private.admin_emails).
 *
 * Conventions (see docs/convex/MIGRATION.md):
 *  - Column names are kept as in Postgres (snake_case), so every RPC returns the same JSON keys as before.
 *  - Timestamps are ISO-8601 UTC strings (Date#toISOString, millisecond precision); dates are "YYYY-MM-DD".
 *    Both sort correctly as strings, so they are used directly in index ranges.
 *  - SQL NULL is stored as an explicit null (field type `T | null`), so JSON output keeps its nulls.
 *  - Credits are integer tenths, ledger amounts and cents are integers, exactly as in Postgres.
 *    Claude USD amounts (numeric(12,6)) are stored as integer micro-dollars (`*_micro`) so the spend
 *    governor's arithmetic stays exact.
 *  - Rows imported from Supabase keep their old primary key in `legacy_id` (indexed), so old ids in links,
 *    storage keys and provider metadata keep resolving.
 *  - The `profiles` table is merged into Convex Auth's `users` table.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any value type is allowed
const n = <T extends Validator<any, "required", any>>(t: T) => v.union(t, v.null());
const lit = <const T extends string[]>(...values: T) => v.union(...values.map((x) => v.literal(x))) as Validator<T[number], "required", never>;
const S = v.string();
const N = v.number();
const B = v.boolean();
const A = v.any();
const legacy = { legacy_id: n(S) };

export const UNITS = ["generation", "export"] as const;
const unit = lit(...UNITS);

export default defineSchema({
  ...authTables,
  // One-off Supabase → Convex copy (convex/migrate/staging.ts); emptied with migrate/staging:clear after the import.
  migrationStaging: defineTable({
    table: v.string(),
    sha256: v.string(),
    bytes: v.number(),
    storageId: v.id("_storage"),
    receivedAt: v.number(),
  }).index("by_table_sha", ["table", "sha256"]),

  // Rows from Supabase tables no Era feature reads yet (hub folders, Epoch node moves, old settings), kept verbatim.
  legacyArchive: defineTable({
    source: v.string(),
    row: v.any(),
  }).index("by_source", ["source"]),

  // ── accounts (Supabase auth.users + public.profiles) ────────────────────────
  users: defineTable({
    // Convex Auth fields
    name: v.optional(S),
    image: v.optional(S),
    email: v.optional(S),
    emailVerificationTime: v.optional(N),
    phone: v.optional(S),
    phoneVerificationTime: v.optional(N),
    isAnonymous: v.optional(B),
    // public.profiles (optional: Convex Auth creates the document before Era fills these in)
    full_name: v.optional(n(S)),
    is_admin: v.optional(B),
    unlimited: v.optional(B),
    priority: v.optional(B),
    stripe_customer_id: v.optional(n(S)),
    stripe_subscription_id: v.optional(n(S)),
    epoch_mode: v.optional(n(lit("off", "shadow", "on"))),
    // widened 2026-11-28 (additive): the Motion and AI video switches (src/lib/epoch/features.ts), all off unless set
    epoch_features: v.optional(n(v.array(lit("voice", "dub", "lipsync", "languages", "export", "editing", "explainer", "camera", "sketch", "vfx", "sketch_footage", "ai_effects", "ai_characters")))),
    // public.brand_kits (20261120120000): the creator's brand kit, shape checked by Era (src/lib/epoch/editing.ts)
    brand_kit: v.optional(n(v.any())),
    created_at: v.optional(S),
    /** the customer deleted their account (rpc/removal.ts) */
    deleted_at: v.optional(S),
    legacy_id: v.optional(n(S)),
  })
    .index("email", ["email"])
    .index("phone", ["phone"])
    .index("by_legacy_id", ["legacy_id"])
    .index("by_stripe_customer_id", ["stripe_customer_id"])
    .index("by_epoch_mode", ["epoch_mode"]),

  admin_emails: defineTable({ email: S }).index("by_email", ["email"]),

  // ── studio (base schema) ────────────────────────────────────────────────────
  projects: defineTable({
    ref: S,
    user_id: v.id("users"),
    mode: S,
    title: S,
    prompt: S,
    look_id: n(S),
    aspect: S,
    duration_seconds: N,
    brief: n(A),
    files: A,
    credits: N,
    credits_tenths: n(N),
    priority: B,
    status: S,
    delivery_url: n(S),
    created_at: S,
    updated_at: S,
    deleted_at: n(S),
    ...legacy,
  })
    .index("by_ref", ["ref"])
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_created", ["created_at"])
    .index("by_legacy_id", ["legacy_id"]),

  orders: defineTable({
    session_id: S,
    user_id: n(v.id("users")),
    product_id: S,
    credits: N,
    amount_total: n(N),
    currency: n(S),
    email: n(S),
    created_at: S,
  })
    .index("by_session_id", ["session_id"])
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_user_product", ["user_id", "product_id"]),

  api_keys: defineTable({
    user_id: v.id("users"),
    name: S,
    prefix: S,
    hash: S,
    created_at: S,
    last_used_at: n(S),
    revoked_at: n(S),
    ...legacy,
  })
    .index("by_hash", ["hash"])
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),

  /** The retired per-minute studio ledger (balance = sum of deltas). Kept: video jobs and auto-refill read it. */
  credit_ledger: defineTable({ user_id: v.id("users"), delta: N, reason: S, ref: n(S), note: n(S), created_at: S, ...legacy })
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),

  // ── video jobs (20261011150000; private.video_job_links merged in) ─────────
  video_jobs: defineTable({
    user_id: v.id("users"),
    project_ref: S,
    parent_job_id: n(v.id("video_jobs")),
    version: N,
    kind: lit("generate", "revise"),
    client_request_id: S,
    prompt: S,
    options: A,
    reference_files: A,
    credits: N,
    refunded: B,
    status: lit("waiting", "submitting", "queued", "in_progress", "delivering", "completed", "failed", "canceled", "needs_attention"),
    stage: n(lit("planning", "generating", "finishing", "rendering")),
    progress_done: n(N),
    progress_total: n(N),
    failure: n(S),
    attempts: N,
    next_check_at: n(S),
    submitted_at: n(S),
    completed_at: n(S),
    result_key: n(S),
    result_size: n(N),
    provider: n(S),
    provider_job_id: n(S),
    created_at: S,
    updated_at: S,
    ...legacy,
  })
    .index("by_user_request", ["user_id", "client_request_id"])
    .index("by_project_version", ["project_ref", "version"])
    .index("by_status_next_check", ["status", "next_check_at"])
    .index("by_status_updated", ["status", "updated_at"])
    .index("by_user_status", ["user_id", "status"])
    .index("by_provider_job", ["provider", "provider_job_id"])
    .index("by_legacy_id", ["legacy_id"]),
  video_webhook_events: defineTable({ event_id: S, received_at: S }).index("by_event_id", ["event_id"]),

  auto_refill: defineTable({
    user_id: v.id("users"),
    product_id: lit("take", "scene", "sequence", "feature", "studio"),
    customer_id: S,
    payment_method_id: S,
    active: B,
    charging_until: n(S),
    claim_key: n(S),
    failures: N,
    last_error: n(S),
    last_charged_at: n(S),
    updated_at: S,
  }).index("by_user", ["user_id"]),

  // ── billing ledger (20261015120000) ─────────────────────────────────────────
  billing_controls: defineTable({ submissions_blocked: B, reason: S, updated_by: S, updated_at: S }),
  billing_accounts: defineTable({ user_id: v.id("users"), frozen: B, frozen_reason: n(S), frozen_at: n(S), created_at: S, updated_at: S })
    .index("by_user", ["user_id"])
    .index("by_frozen", ["frozen"]),
  billing_subscriptions: defineTable({
    provider: S,
    provider_subscription_id: S,
    user_id: v.id("users"),
    customer_ref: n(S),
    price_ref: n(S),
    plan_id: n(S),
    status: lit("incomplete", "trialing", "active", "past_due", "unpaid", "paused", "canceled", "expired"),
    current_period_end: n(S),
    cancel_at_period_end: B,
    ended_at: n(S),
    payment_method_status: lit("present", "missing", "unknown"),
    payment_method_updated_at: n(S),
    last_payment_failed_at: n(S),
    provider_updated_at: S,
    created_at: S,
    updated_at: S,
    ...legacy,
  })
    .index("by_provider_ref", ["provider", "provider_subscription_id"])
    .index("by_provider_customer", ["provider", "customer_ref"])
    .index("by_user_updated", ["user_id", "updated_at"])
    .index("by_status_period", ["status", "current_period_end"])
    .index("by_provider_status_period", ["provider", "status", "current_period_end"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_payments: defineTable({
    provider: S,
    provider_payment_id: S,
    user_id: v.id("users"),
    subscription_id: v.id("billing_subscriptions"),
    kind: lit("initial", "renewal", "upgrade"),
    plan_id: S,
    amount_cents: N,
    currency: S,
    status: lit("paid", "partially_refunded", "refunded", "charged_back"),
    refunded_cents: N,
    test_mode: B,
    paid_at: S,
    created_at: S,
    ...legacy,
  })
    .index("by_provider_ref", ["provider", "provider_payment_id"])
    .index("by_subscription_paid", ["subscription_id", "paid_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_periods: defineTable({
    user_id: v.id("users"),
    subscription_id: v.id("billing_subscriptions"),
    seq: N,
    payment_id: v.id("billing_payments"),
    plan_id: S,
    starts_at: S,
    gen_allowance: N,
    export_allowance: N,
    gen_rollover_limit: N,
    export_rollover_limit: N,
    gen_carried_in: N,
    export_carried_in: N,
    gen_released_kept: N,
    export_released_kept: N,
    gen_level: N,
    export_level: N,
    created_at: S,
    ...legacy,
  })
    .index("by_subscription_seq", ["subscription_id", "seq"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_plan_changes: defineTable({
    user_id: v.id("users"),
    subscription_id: v.id("billing_subscriptions"),
    from_plan_id: n(S),
    to_plan_id: S,
    status: lit("requested", "applied", "failed", "superseded"),
    payment_id: n(v.id("billing_payments")),
    requested_by: S,
    detail: n(S),
    created_at: S,
    updated_at: S,
    ...legacy,
  })
    .index("by_subscription_status_created", ["subscription_id", "status", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_lots: defineTable({
    ord: N,
    user_id: v.id("users"),
    unit,
    kind: lit("plan", "upgrade", "adjustment"),
    payment_id: n(v.id("billing_payments")),
    period_id: n(v.id("billing_periods")),
    amount: N,
    unspent: N,
    reserved: N,
    consumed: N,
    expired: N,
    revoked: N,
    revoked_at: n(S),
    granted_at: S,
    ...legacy,
  })
    .index("by_ord", ["ord"])
    .index("by_user_unit_ord", ["user_id", "unit", "ord"])
    .index("by_payment_ord", ["payment_id", "ord"])
    .index("by_period", ["period_id"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_operations: defineTable({
    user_id: v.id("users"),
    client_request_id: S,
    project_ref: n(S),
    parent_operation_id: n(v.id("billing_operations")),
    video_job_id: n(S),
    kind: lit("generate", "revise", "render"),
    provider: S,
    cost_control: lit("provider_cap", "guaranteed_max", "estimate_margin"),
    max_generation: N,
    max_export: N,
    request: A,
    state: lit("reserved", "submitting", "submission_uncertain", "running", "stopping", "completed", "failed", "canceled", "reconciling", "settled", "released"),
    provider_job_id: n(S),
    attempts: N,
    next_attempt_at: n(S),
    stop_requested_at: n(S),
    stop_reason: n(S),
    stop_code: n(lit("customer", "operator", "funding_reversed", "out_of_credits", "daily_limit")),
    margin_percent: n(N),
    provider_estimate: n(A),
    overrun_generation: N,
    overrun_export: N,
    provider_balance_before: n(N),
    provider_balance_after: n(N),
    delivery_attempts: N,
    terminal_status: n(lit("completed", "failed", "canceled")),
    result: n(A),
    partial_result: n(A),
    detail: n(S),
    usage_conflict: B,
    created_at: S,
    updated_at: S,
    submitted_at: n(S),
    terminal_at: n(S),
    closed_at: n(S),
    ...legacy,
  })
    .index("by_user_request", ["user_id", "client_request_id"])
    .index("by_provider_job", ["provider", "provider_job_id"])
    .index("by_user_state", ["user_id", "state"])
    .index("by_state_next", ["state", "next_attempt_at"])
    .index("by_state_updated", ["state", "updated_at"])
    .index("by_project_created", ["project_ref", "created_at"])
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_provider_submitted", ["provider", "submitted_at"])
    .index("by_provider_terminal", ["provider", "terminal_at"])
    .index("by_closed", ["closed_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_reservations: defineTable({
    operation_id: v.id("billing_operations"),
    user_id: v.id("users"),
    unit,
    amount: N,
    consumed: N,
    released: N,
    status: lit("held", "settled", "released"),
    created_at: S,
    closed_at: n(S),
    ...legacy,
  })
    .index("by_operation_unit", ["operation_id", "unit"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_reservation_lots: defineTable({
    reservation_id: v.id("billing_reservations"),
    lot_id: v.id("billing_lots"),
    seq: N,
    amount: N,
    consumed: N,
    released: N,
  })
    .index("by_reservation_seq", ["reservation_id", "seq"])
    .index("by_reservation_lot", ["reservation_id", "lot_id"])
    .index("by_lot", ["lot_id"]),
  billing_usage_reports: defineTable({
    operation_id: v.id("billing_operations"),
    unit,
    mode: lit("cumulative", "incremental"),
    source: S,
    source_ref: S,
    quantity: N,
    final: B,
    actor: S,
    reported_at: S,
    ...legacy,
  })
    .index("by_operation_unit_reported", ["operation_id", "unit", "reported_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_ledger: defineTable({
    user_id: v.id("users"),
    unit,
    entry: lit("grant", "upgrade_grant", "expire", "reserve", "consume", "release", "revoke", "adjust"),
    amount: N,
    reserved_delta: N,
    remaining_after: N,
    reserved_after: N,
    lot_id: n(v.id("billing_lots")),
    payment_id: n(v.id("billing_payments")),
    period_id: n(v.id("billing_periods")),
    operation_id: n(v.id("billing_operations")),
    reservation_id: n(v.id("billing_reservations")),
    provider_job_id: n(S),
    project_ref: n(S),
    actor: S,
    reason: S,
    created_at: S,
    ...legacy,
  })
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_shortfalls: defineTable({
    user_id: v.id("users"),
    unit,
    amount: N,
    cause: lit("refund", "chargeback", "usage_excess"),
    payment_id: n(v.id("billing_payments")),
    operation_id: n(v.id("billing_operations")),
    status: lit("open", "resolved"),
    resolution: n(S),
    resolved_by: n(S),
    resolved_at: n(S),
    created_at: S,
    ...legacy,
  })
    .index("by_user_status", ["user_id", "status"])
    .index("by_status_created", ["status", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_incidents: defineTable({
    kind: lit(
      "cap_breach", "missing_usage", "conflicting_usage", "late_usage", "uncertain_submission", "stuck_operation", "shortfall",
      "partial_refund_review", "upgrade_refunded", "payment_unmatched", "payment_amount_mismatch", "plan_change_unmatched",
      "out_of_order_payment", "test_payment", "subscription_owner_mismatch", "event_unprocessable", "non_integer_usage",
      "payment_disputed", "duplicate_subscription", "cost_overrun", "unreported_provider_usage", "provider_usage_mismatch",
    ),
    severity: lit("warning", "critical"),
    user_id: n(v.id("users")),
    operation_id: n(v.id("billing_operations")),
    payment_id: n(v.id("billing_payments")),
    blocks_account: B,
    details: A,
    dedupe_key: n(S),
    status: lit("open", "resolved"),
    resolved_by: n(S),
    resolved_reason: n(S),
    resolved_at: n(S),
    created_at: S,
    ...legacy,
  })
    .index("by_dedupe_key", ["dedupe_key"])
    .index("by_status_created", ["status", "created_at"])
    .index("by_operation_kind_status", ["operation_id", "kind", "status"])
    .index("by_user_status", ["user_id", "status"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_provider_events: defineTable({
    provider: S,
    event_name: S,
    dedupe_key: S,
    payload: A,
    status: lit("received", "processed", "ignored", "pending_retry", "needs_review"),
    attempts: N,
    last_error: n(S),
    received_at: S,
    processed_at: n(S),
    ...legacy,
  })
    .index("by_provider_dedupe", ["provider", "dedupe_key"])
    .index("by_status_received", ["status", "received_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_audit_log: defineTable({ actor: S, action: S, target: n(S), reason: S, details: A, created_at: S, ...legacy })
    .index("by_created", ["created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_drafts: defineTable({
    user_id: v.id("users"),
    client_request_id: S,
    project_ref: n(S),
    parent_operation_id: n(v.id("billing_operations")),
    kind: lit("generate", "revise", "render"),
    provider: S,
    request: A,
    max_generation: N,
    max_export: N,
    reason: S,
    status: lit("waiting", "resumed", "discarded"),
    resumed_operation_id: n(v.id("billing_operations")),
    created_at: S,
    updated_at: S,
    ...legacy,
  })
    .index("by_user_request", ["user_id", "client_request_id"])
    .index("by_user_status_created", ["user_id", "status", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_payment_failures: defineTable({
    provider: S,
    provider_payment_id: S,
    attempt: N,
    subscription_id: n(v.id("billing_subscriptions")),
    user_id: n(v.id("users")),
    reason: lit("initial", "renewal", "plan_change"),
    amount_cents: n(N),
    currency: n(S),
    failure_code: n(S),
    next_retry_at: n(S),
    final: B,
    occurred_at: S,
    created_at: S,
    ...legacy,
  })
    .index("by_provider_payment_attempt", ["provider", "provider_payment_id", "attempt"])
    .index("by_occurred", ["occurred_at"])
    .index("by_subscription_occurred", ["subscription_id", "occurred_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_notifications: defineTable({
    user_id: v.id("users"),
    kind: lit("renewal_reminder", "payment_failed", "payment_method_needed", "plan_cancelled"),
    dedupe_key: S,
    status: lit("sending", "sent", "failed"),
    details: A,
    attempts: N,
    created_at: S,
    updated_at: S,
    ...legacy,
  })
    .index("by_dedupe_key", ["dedupe_key"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_provider_checks: defineTable({
    provider: S,
    operation_id: v.id("billing_operations"),
    kind: lit("job", "gap"),
    expected: N,
    observed: N,
    difference: N,
    details: A,
    created_at: S,
    ...legacy,
  })
    .index("by_operation_kind", ["operation_id", "kind"])
    .index("by_created", ["created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  billing_provider_spend: defineTable({
    provider: S,
    operation_id: v.id("billing_operations"),
    day: S,
    amount: N,
    reason: lit("set_aside", "estimate", "overrun", "returned"),
    created_at: S,
    ...legacy,
  })
    .index("by_provider_day", ["provider", "day"])
    .index("by_operation_day", ["operation_id", "day"])
    .index("by_legacy_id", ["legacy_id"]),

  // ── Kashier (20261021120000) ────────────────────────────────────────────────
  kashier_checkouts: defineTable({
    order_id: S,
    kind: lit("subscribe", "recover"),
    user_id: v.id("users"),
    plan_id: lit("take", "scene", "sequence", "feature", "studio"),
    amount_cents: N,
    currency: S,
    subscription_ref: S,
    period_end: n(S),
    status: lit("open", "paid"),
    created_at: S,
    paid_at: n(S),
  }).index("by_order_id", ["order_id"]),
  kashier_cards: defineTable({
    subscription_ref: S,
    user_id: v.id("users"),
    customer_reference: S,
    card_token: n(S),
    agreement_id: n(S),
    masked_card: n(S),
    updated_at: S,
  }).index("by_subscription_ref", ["subscription_ref"]),
  kashier_renewals: defineTable({
    order_id: S,
    subscription_ref: S,
    period_end: S,
    attempt: N,
    amount_cents: N,
    state: lit("pending", "paid", "failed", "unknown"),
    detail: n(S),
    created_at: S,
    finished_at: n(S),
  })
    .index("by_order_id", ["order_id"])
    .index("by_ref_period", ["subscription_ref", "period_end"]),

  // ── Claude studio (20261019120000 … 20261023120000) ─────────────────────────
  claude_settings: defineTable({ key: S, value: S, updated_at: S, updated_by: S }).index("by_key", ["key"]),
  claude_wallets: defineTable({ user_id: v.id("users"), balance_tenths: N, plan_tenths: N, updated_at: S }).index("by_user", ["user_id"]),
  claude_jobs: defineTable({
    user_id: v.id("users"),
    kind: lit("caption_only", "full_motion", "hybrid", "other"),
    job_type: lit("export", "revision", "analysis"),
    parent_job_id: n(v.id("claude_jobs")),
    routed_model: S,
    model: S,
    status: lit("queued", "running", "succeeded", "failed", "cancelled"),
    low_balance: B,
    queued_reason: n(S),
    credits_tenths: N,
    refunded: B,
    est_cost_micro: N,
    reserved_month: n(S),
    reserved_day: n(S),
    cost_micro: n(N),
    input: A,
    client_request_id: n(S),
    output: n(S),
    error: n(S),
    byok: B,
    /** language, model and preview_times of the transcript (the full JSON is in claude_transcripts) */
    transcript_meta: n(A),
    transcript_status: n(lit("pending", "done", "failed")),
    transcript_token_hash: n(S),
    transcript_sandbox: n(S),
    transcript_started_at: n(S),
    created_at: S,
    started_at: n(S),
    finished_at: n(S),
    /** the customer deleted this chat (rpc/removal.ts): its content is gone, the row stays for credit records */
    deleted_at: v.optional(S),
    ...legacy,
  })
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_user_request", ["user_id", "client_request_id"])
    .index("by_status_created", ["status", "created_at"])
    .index("by_parent_type", ["parent_job_id", "job_type"])
    .index("by_user_type_created", ["user_id", "job_type", "created_at"])
    .index("by_type_created", ["job_type", "created_at"])
    .index("by_byok_created", ["byok", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  /** claude_jobs.transcript, kept apart (word timings can be large): the JSON text, as stored in Postgres. */
  claude_transcripts: defineTable({ job_id: v.id("claude_jobs"), json: S }).index("by_job", ["job_id"]),
  claude_credit_ledger: defineTable({
    user_id: v.id("users"),
    entry: lit("grant", "charge", "refund", "adjust", "expire", "revoke", "project", "epoch", "epoch_refund", "shot", "shot_refund"),
    delta_tenths: N,
    balance_after: N,
    job_id: n(v.id("claude_jobs")),
    plan: n(lit("take", "scene", "sequence", "feature", "studio", "starter", "pro")),
    payment_ref: n(S),
    project_ref: n(S),
    epoch_job_id: n(v.id("epoch_jobs")),
    /** Premium AI video shots (rpc/premium.ts): set on 'shot' / 'shot_refund' rows only, absent on every other row. */
    shot_id: v.optional(n(v.id("premium_shots"))),
    actor: S,
    reason: S,
    created_at: S,
    ...legacy,
  })
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_user_entry_created", ["user_id", "entry", "created_at"])
    .index("by_payment_entry", ["payment_ref", "entry"])
    .index("by_job_entry", ["job_id", "entry"])
    .index("by_project_entry", ["project_ref", "entry"])
    .index("by_epoch_job_entry", ["epoch_job_id", "entry"])
    .index("by_shot_entry", ["shot_id", "entry"])
    .index("by_legacy_id", ["legacy_id"]),
  claude_usage: defineTable({
    job_id: v.id("claude_jobs"),
    user_id: v.id("users"),
    model: S,
    input_tokens: N,
    output_tokens: N,
    cache_creation_input_tokens: N,
    cache_read_input_tokens: N,
    cost_micro: N,
    cost_estimated: B,
    outcome: lit("succeeded", "failed"),
    created_at: S,
    ...legacy,
  })
    .index("by_job", ["job_id"])
    .index("by_created", ["created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  claude_spend_months: defineTable({ month: S, month_spend_micro: N, reserved_micro: N, updated_at: S }).index("by_month", ["month"]),
  claude_spend_days: defineTable({ day: S, spend_micro: N, reserved_micro: N, updated_at: S }).index("by_day", ["day"]),
  claude_byok_keys: defineTable({ user_id: v.id("users"), ciphertext: S, hint: S, created_at: S, updated_at: S }).index("by_user", ["user_id"]),
  claude_renders: defineTable({
    user_id: v.id("users"),
    plan_job_id: v.id("claude_jobs"),
    export_id: v.id("claude_jobs"),
    status: lit("queued", "rendering", "done", "failed", "expired"),
    attempt: N,
    progress: n(N),
    mock: B,
    media_key: n(S),
    aspect: n(lit("9:16", "16:9", "1:1", "4:5")),
    spec: A,
    token_hash: n(S),
    sandbox: n(S),
    output_key: n(S),
    output_bytes: n(N),
    duration_s: n(N),
    error: n(S),
    created_at: S,
    started_at: S,
    finished_at: n(S),
    expires_at: n(S),
    ...legacy,
  })
    .index("by_plan_job", ["plan_job_id"])
    .index("by_user_status", ["user_id", "status"])
    .index("by_user_started", ["user_id", "started_at"])
    .index("by_status_started", ["status", "started_at"])
    .index("by_status_expires", ["status", "expires_at"])
    .index("by_legacy_id", ["legacy_id"]),

  // ── Epoch (20261027120000, 20261027180000) ──────────────────────────────────
  epoch_runs: defineTable({
    job_id: v.id("claude_jobs"),
    user_id: v.id("users"),
    mode: lit("shadow", "on"),
    status: lit("ok", "failed"),
    used: B,
    epoch_asset_id: n(S),
    epoch_timeline_id: n(S),
    created_by: n(lit("heuristic", "brain")),
    critique_score: n(N),
    latency_ms: n(N),
    review_pair_id: n(S),
    final_sent: B,
    error: n(S),
    created_at: S,
  })
    .index("by_job", ["job_id"])
    .index("by_created", ["created_at"]),
  epoch_jobs: defineTable({
    user_id: v.id("users"),
    kind: lit("voice", "speech", "dub", "export"),
    status: lit("preparing", "running", "succeeded", "failed"),
    epoch_job_id: n(S),
    source_job_id: n(v.id("claude_jobs")),
    voice_id: n(N),
    params: A,
    credits_tenths: N,
    refunded: B,
    result: n(A),
    error: n(S),
    progress: n(N),
    client_request_id: n(S),
    created_at: S,
    updated_at: S,
    finished_at: n(S),
    ...legacy,
  })
    .index("by_user_request", ["user_id", "client_request_id"])
    .index("by_epoch_job", ["epoch_job_id"])
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_user_source_created", ["user_id", "source_job_id", "created_at"])
    .index("by_user_kind_created", ["user_id", "kind", "created_at"])
    .index("by_legacy_id", ["legacy_id"]),
  // Premium AI video shots (rpc/premium.ts): charged when created, refunded once if they fail. `model` and the provider
  // fields are server-side only; customers see the tier.
  /**
   * AI characters (src/lib/premium/characters.ts, rpc/characters.ts): a name, a look and up to four reference pictures,
   * and for a real face the owner's consent with its provenance (SHA-256s of the statement, the release and each
   * picture). Deleting sets deleted_at and the consent's revoked_at; the row stays as the audit trail.
   */
  ai_characters: defineTable({
    user_id: v.id("users"),
    name: S,
    description: S,
    kind: lit("fictional", "real_person"),
    references: v.array(v.object({ key: S, sha256: S })),
    consent: n(
      v.object({
        id: S,
        subject: lit("me", "someone_else"),
        subject_name: S,
        adult: v.literal(true),
        statement_version: S,
        statement_sha256: S,
        attestation_key: n(S),
        attestation_sha256: n(S),
        reference_sha256: v.array(S),
        created_at: S,
        revoked_at: n(S),
      }),
    ),
    created_at: S,
    deleted_at: n(S),
  }).index("by_user_created", ["user_id", "created_at"]),

  premium_shots: defineTable({
    user_id: v.id("users"),
    tier: lit("premium", "ultra"),
    model: S,
    prompt: S,
    image_key: n(S),
    /** Camera move / template ids (src/lib/premium/tiers.ts). Optional: older rows have neither. */
    preset: v.optional(n(S)),
    template: v.optional(n(S)),
    aspect: S,
    duration_s: N,
    audio: B,
    status: lit("preparing", "running", "succeeded", "failed"),
    provider_request_id: n(S),
    status_url: n(S),
    response_url: n(S),
    credits_tenths: N,
    /** Estimated provider cost (list price × seconds), micro-USD: what the daily / monthly spend caps add up. */
    cost_micro: N,
    refunded: B,
    result_key: n(S),
    result_bytes: n(N),
    error: n(S),
    client_request_id: n(S),
    created_at: S,
    updated_at: S,
    finished_at: n(S),
  })
    .index("by_user_request", ["user_id", "client_request_id"])
    .index("by_user_created", ["user_id", "created_at"])
    .index("by_provider_request", ["provider_request_id"])
    .index("by_created", ["created_at"])
    .index("by_status_updated", ["status", "updated_at"]),
  /** One-time tokens a Convex cron hands the Next.js sweep route (convex/premiumSweep.ts); claimed once through the gateway. */
  premium_sweeps: defineTable({ token: S, created_at: S, used: B }).index("by_token", ["token"]).index("by_created", ["created_at"]),
  epoch_webhook_events: defineTable({ event_id: S, type: S, epoch_job_id: n(S), matched: B, received_at: S })
    .index("by_event_id", ["event_id"])
    .index("by_received", ["received_at"]),

  // ── teams and review (rpc/teams.ts, rpc/review.ts) ──────────────────────────
  /** A team: shared review links, one brand kit with rules, and the team's data choices. One owned per account. */
  workspaces: defineTable({
    name: S,
    owner_id: v.id("users"),
    /** "Your footage is never used to train models": every member's training choice is off and locked. */
    no_training: B,
    /** The team's brand kit (same shape as users.brand_kit) and its rules (src/lib/teams/brand-rules.ts). */
    brand_kit: n(A),
    brand_rules: n(A),
    created_at: S,
    updated_at: S,
  }).index("by_owner", ["owner_id"]),
  workspace_members: defineTable({
    workspace_id: v.id("workspaces"),
    /** null until the invite is accepted. */
    user_id: n(v.id("users")),
    email: S,
    role: lit("owner", "editor", "reviewer"),
    status: lit("invited", "active"),
    /** SHA-256 of the one-time invite token (the token itself is only in the invite email). */
    invite_hash: n(S),
    invite_expires: n(S),
    invited_by: v.id("users"),
    created_at: S,
    joined_at: n(S),
  })
    .index("by_workspace", ["workspace_id"])
    .index("by_user", ["user_id"])
    .index("by_invite_hash", ["invite_hash"])
    .index("by_email", ["email"])
    .index("by_workspace_email", ["workspace_id", "email"]),
  workspace_activity: defineTable({
    workspace_id: v.id("workspaces"),
    actor_id: n(v.id("users")),
    actor: S,
    action: S,
    target: n(S),
    created_at: S,
  }).index("by_workspace_created", ["workspace_id", "created_at"]),
  /** A no-login review link for one video and its later versions. Only SHA-256 hashes of the link token are stored. */
  review_links: defineTable({
    owner_id: v.id("users"),
    workspace_id: n(v.id("workspaces")),
    title: S,
    /** A random nonce: the link token is an HMAC of it with a key only the Next.js server holds. */
    token_nonce: S,
    token_hash: S,
    password_salt: n(S),
    password_hash: n(S),
    expires_at: n(S),
    revoked: B,
    allow_download: B,
    decision: lit("open", "approved", "changes"),
    decision_by: n(S),
    decision_note: n(S),
    decided_at: n(S),
    /** Each version is a durable copy of a render (reviews/<owner>/<link>/v<n>.mp4), kept until the link is deleted. */
    versions: v.array(v.object({ label: S, video_key: S, render_ref: S, duration: n(N), aspect: n(S), fps: N, bytes: n(N), added_at: S })),
    pw_fail_count: N,
    pw_fail_since: n(S),
    last_notified_at: n(S),
    created_at: S,
    updated_at: S,
  })
    .index("by_token_hash", ["token_hash"])
    .index("by_owner_created", ["owner_id", "created_at"])
    .index("by_workspace_created", ["workspace_id", "created_at"]),
  review_comments: defineTable({
    link_id: v.id("review_links"),
    version: N,
    /** The exact frame (at `fps`) the comment is on. */
    frame: N,
    fps: N,
    /** A pin on the frame, as fractions of its width and height. */
    x: n(N),
    y: n(N),
    /** Strokes drawn on the frame: [{ color, points: [[x, y], ...] }] in fractions of the frame. */
    drawing: n(A),
    body: S,
    author_name: S,
    author_user_id: n(v.id("users")),
    /** SHA-256 of a random key the reviewer's browser keeps, so they can delete their own comment. */
    author_key_hash: n(S),
    mentions: v.array(S),
    parent_id: n(v.id("review_comments")),
    resolved: B,
    resolved_by: n(S),
    created_at: S,
  }).index("by_link_created", ["link_id", "created_at"]),

  // ── public status page (rpc/status.ts) ──────────────────────────────────────
  status_checks: defineTable({ service: S, state: lit("operational", "degraded", "down"), latency_ms: n(N), detail: n(S), checked_at: S })
    .index("by_service_checked", ["service", "checked_at"])
    .index("by_checked", ["checked_at"]),
  status_incidents: defineTable({ service: S, state: lit("degraded", "down"), summary: S, started_at: S, resolved_at: n(S), alerted: B })
    .index("by_started", ["started_at"])
    .index("by_service_started", ["service", "started_at"]),
  /**
   * Connected social accounts (src/lib/social): one row per user and platform. Tokens are sealed by the Next.js
   * server (AES-256-GCM, key SOCIAL_TOKEN_KEY) before they reach here, so this table only ever holds ciphertext.
   */
  social_accounts: defineTable({
    user_id: v.id("users"),
    platform: lit("youtube", "tiktok", "twitch", "instagram"),
    account_id: S,
    account_name: S,
    avatar_url: n(S),
    scopes: v.array(S),
    access_sealed: S,
    refresh_sealed: n(S),
    expires_at: n(S),
    connected_at: S,
    updated_at: S,
  })
    .index("by_user", ["user_id"])
    .index("by_user_platform", ["user_id", "platform"]),
  /** Finished edits posted (or scheduled) to a connected account. */
  social_posts: defineTable({
    user_id: v.id("users"),
    platform: lit("youtube", "tiktok", "twitch", "instagram"),
    render_id: S,
    title: S,
    caption: S,
    privacy: S,
    status: lit("scheduled", "processing", "sent", "published", "failed"),
    publish_at: n(S),
    remote_id: n(S),
    url: n(S),
    error: n(S),
    attempts: v.number(),
    created_at: S,
    updated_at: S,
  })
    .index("by_user", ["user_id"])
    .index("by_status", ["status"]),
});
