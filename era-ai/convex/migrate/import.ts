import { v } from "convex/values";
import type { Doc, Id, TableNames } from "../_generated/dataModel";
import { internalMutation, mutation, type MutationCtx } from "../_generated/server";
import schema from "../schema";
import { transcriptMeta } from "../lib/claude";
import { fail, safeEqual } from "../lib/util";

/**
 * Supabase → Convex data import. Input: one JSONL file per Postgres table, as produced by
 *   \copy (select row_to_json(t) from <schema>.<table> t) to '<schema>.<table>.jsonl'
 * The script (run.script.mjs) sends each file in batches, in SOURCES order, to `importRows`.
 *
 * - Every uuid / bigint primary key is kept in `legacy_id`; foreign keys are mapped to Convex ids through it.
 * - Tables with a natural key (user_id, order_id, key, day…) are upserted on that key.
 * - Re-running is safe: existing rows are found again and patched, nothing is duplicated. Self references
 *   (parent jobs and operations) are filled in on a second pass (the script runs those tables twice).
 * - auth.users becomes Convex Auth users + password accounts (bcrypt hash kept, re-hashed at the next sign-in).
 *   Sessions and refresh tokens are not imported: everyone signs in again once.
 */

type Row = Record<string, unknown>;
type Spec = {
  table: TableNames;
  /** how an already imported row is found again */
  key: { legacy: string } | { natural: string[]; index?: string };
  /** foreign key columns → the table they point to (resolved through legacy_id) */
  refs?: Record<string, TableNames>;
  /** USD numeric columns → integer micro-dollar fields */
  micro?: Record<string, string>;
  /** values for non-null Convex fields the export may not have */
  defaults?: Record<string, unknown>;
  transform?: (row: Row) => Row;
};

const U = "users" as const;
export const SOURCES: Record<string, Spec> = {
  "private.admin_emails": { table: "admin_emails", key: { natural: ["email"], index: "by_email" }, transform: (r) => ({ email: String(r.email).toLowerCase() }) },
  "public.projects": { table: "projects", key: { natural: ["ref"], index: "by_ref" }, refs: { user_id: U }, defaults: { credits_tenths: null, look_id: null, brief: null, delivery_url: null, deleted_at: null, files: [], priority: false } },
  "public.orders": { table: "orders", key: { natural: ["session_id"], index: "by_session_id" }, refs: { user_id: U }, defaults: { credits: 0, amount_total: null, currency: null, email: null } },
  "public.api_keys": { table: "api_keys", key: { legacy: "id" }, refs: { user_id: U }, defaults: { last_used_at: null, revoked_at: null }, transform: (r) => ({ ...r, hash: r.hash ?? r.key_hash }) },
  "public.credit_ledger": { table: "credit_ledger", key: { legacy: "id" }, refs: { user_id: U }, defaults: { ref: null, note: null } },
  "public.video_jobs": { table: "video_jobs", key: { legacy: "id" }, refs: { user_id: U, parent_job_id: "video_jobs" }, defaults: { provider: null, provider_job_id: null } },
  "private.video_job_links": { table: "video_jobs", key: { legacy: "job_id" } },
  "private.video_webhook_events": { table: "video_webhook_events", key: { natural: ["event_id"], index: "by_event_id" } },
  "private.auto_refill": { table: "auto_refill", key: { natural: ["user_id"], index: "by_user" }, refs: { user_id: U } },
  "billing.controls": { table: "billing_controls", key: { natural: [] }, transform: ({ id, ...r }) => (void id, r) },
  "billing.accounts": { table: "billing_accounts", key: { natural: ["user_id"], index: "by_user" }, refs: { user_id: U } },
  "billing.subscriptions": { table: "billing_subscriptions", key: { legacy: "id" }, refs: { user_id: U } },
  "billing.payments": { table: "billing_payments", key: { legacy: "id" }, refs: { user_id: U, subscription_id: "billing_subscriptions" } },
  "billing.periods": { table: "billing_periods", key: { legacy: "id" }, refs: { user_id: U, subscription_id: "billing_subscriptions", payment_id: "billing_payments" } },
  "billing.plan_changes": { table: "billing_plan_changes", key: { legacy: "id" }, refs: { user_id: U, subscription_id: "billing_subscriptions", payment_id: "billing_payments" } },
  "billing.lots": { table: "billing_lots", key: { legacy: "id" }, refs: { user_id: U, payment_id: "billing_payments", period_id: "billing_periods" } },
  "billing.operations": { table: "billing_operations", key: { legacy: "id" }, refs: { user_id: U, parent_operation_id: "billing_operations" }, transform: (r) => ({ ...r, video_job_id: r.video_job_id ?? null }) },
  "billing.reservations": { table: "billing_reservations", key: { legacy: "id" }, refs: { operation_id: "billing_operations", user_id: U } },
  "billing.reservation_lots": { table: "billing_reservation_lots", key: { natural: ["reservation_id", "lot_id"], index: "by_reservation_lot" }, refs: { reservation_id: "billing_reservations", lot_id: "billing_lots" } },
  "billing.usage_reports": { table: "billing_usage_reports", key: { legacy: "id" }, refs: { operation_id: "billing_operations" } },
  "billing.ledger": {
    table: "billing_ledger", key: { legacy: "id" },
    refs: { user_id: U, lot_id: "billing_lots", payment_id: "billing_payments", period_id: "billing_periods", operation_id: "billing_operations", reservation_id: "billing_reservations" },
  },
  "billing.shortfalls": { table: "billing_shortfalls", key: { legacy: "id" }, refs: { user_id: U, payment_id: "billing_payments", operation_id: "billing_operations" } },
  "billing.incidents": { table: "billing_incidents", key: { legacy: "id" }, refs: { user_id: U, operation_id: "billing_operations", payment_id: "billing_payments" } },
  "billing.provider_events": { table: "billing_provider_events", key: { legacy: "id" } },
  "billing.audit_log": { table: "billing_audit_log", key: { legacy: "id" } },
  "billing.drafts": { table: "billing_drafts", key: { legacy: "id" }, refs: { user_id: U, parent_operation_id: "billing_operations", resumed_operation_id: "billing_operations" } },
  "billing.payment_failures": { table: "billing_payment_failures", key: { legacy: "id" }, refs: { subscription_id: "billing_subscriptions", user_id: U } },
  "billing.notifications": { table: "billing_notifications", key: { legacy: "id" }, refs: { user_id: U } },
  "billing.provider_checks": { table: "billing_provider_checks", key: { legacy: "id" }, refs: { operation_id: "billing_operations" } },
  "billing.provider_spend": { table: "billing_provider_spend", key: { legacy: "id" }, refs: { operation_id: "billing_operations" } },
  "billing.kashier_checkouts": { table: "kashier_checkouts", key: { natural: ["order_id"], index: "by_order_id" }, refs: { user_id: U } },
  "billing.kashier_cards": { table: "kashier_cards", key: { natural: ["subscription_ref"], index: "by_subscription_ref" }, refs: { user_id: U } },
  "billing.kashier_renewals": { table: "kashier_renewals", key: { natural: ["order_id"], index: "by_order_id" } },
  "public.claude_settings": { table: "claude_settings", key: { natural: ["key"], index: "by_key" } },
  "public.claude_wallets": { table: "claude_wallets", key: { natural: ["user_id"], index: "by_user" }, refs: { user_id: U }, defaults: { plan_tenths: 0 } },
  "public.claude_jobs": {
    table: "claude_jobs", key: { legacy: "id" }, refs: { user_id: U, parent_job_id: "claude_jobs" }, micro: { est_cost_usd: "est_cost_micro", cost_usd: "cost_micro" },
    defaults: { byok: false, transcript_status: null, transcript_token_hash: null, transcript_sandbox: null, transcript_started_at: null, client_request_id: null },
    transform: ({ transcript, ...r }) => ({ ...r, transcript_meta: transcriptMeta((transcript ?? null) as Row | null), __transcript: transcript ?? null }),
  },
  "public.epoch_jobs": { table: "epoch_jobs", key: { legacy: "id" }, refs: { user_id: U, source_job_id: "claude_jobs" } },
  "public.claude_credit_ledger": {
    table: "claude_credit_ledger", key: { legacy: "id" }, refs: { user_id: U, job_id: "claude_jobs", epoch_job_id: "epoch_jobs" },
    defaults: { project_ref: null, epoch_job_id: null },
  },
  "public.claude_usage": { table: "claude_usage", key: { legacy: "id" }, refs: { job_id: "claude_jobs", user_id: U }, micro: { cost_usd: "cost_micro" } },
  "public.claude_spend_months": { table: "claude_spend_months", key: { natural: ["month"], index: "by_month" }, micro: { month_spend_usd: "month_spend_micro", reserved_usd: "reserved_micro" } },
  "public.claude_spend_days": { table: "claude_spend_days", key: { natural: ["day"], index: "by_day" }, micro: { spend_usd: "spend_micro", reserved_usd: "reserved_micro" } },
  "public.claude_byok_keys": { table: "claude_byok_keys", key: { natural: ["user_id"], index: "by_user" }, refs: { user_id: U } },
  "public.claude_renders": { table: "claude_renders", key: { legacy: "id" }, refs: { user_id: U, plan_job_id: "claude_jobs", export_id: "claude_jobs" } },
  "public.epoch_runs": { table: "epoch_runs", key: { natural: ["job_id"], index: "by_job" }, refs: { job_id: "claude_jobs", user_id: U } },
  "public.epoch_webhook_events": { table: "epoch_webhook_events", key: { natural: ["event_id"], index: "by_event_id" } },
};
/** auth.users and public.profiles are handled by `importUsers` / the profile merge below; they go first. */
export const ORDER = ["auth.users", "public.profiles", ...Object.keys(SOURCES)];
/** Tables that point at themselves: the script sends them twice so every parent resolves. */
export const SELF_REFERENCING = ["public.video_jobs", "billing.operations", "public.claude_jobs"];

const isTime = (f: string) => /_at$/.test(f) || f === "current_period_end" || f === "period_end";
const toIso = (x: unknown) => (x === null || x === undefined ? null : new Date(String(x)).toISOString());

async function findLegacy(ctx: MutationCtx, table: TableNames, legacyId: unknown) {
  if (legacyId === null || legacyId === undefined) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the table is a parameter; every table with legacy ids has this index
  return (ctx.db.query(table) as any).withIndex("by_legacy_id", (q: any) => q.eq("legacy_id", String(legacyId))).first();
}

/** Maps a Supabase id to the Convex id of the row imported from it (null when that row isn't imported yet). */
async function mapRef(ctx: MutationCtx, table: TableNames, legacyId: unknown): Promise<Id<TableNames> | null> {
  const d = await findLegacy(ctx, table, legacyId);
  return d ? d._id : null;
}

/** Rebuilds a Convex document from a row_to_json row: schema fields only, times as ISO strings, nulls explicit. */
function shape(table: TableNames, row: Row, defaults: Record<string, unknown>) {
  const fields = (schema.tables[table] as unknown as { validator: { fields: Record<string, { isOptional: string; kind: string; members?: { kind: string }[] }> } }).validator.fields;
  const doc: Row = {};
  for (const [f, val] of Object.entries(fields)) {
    let x = Object.prototype.hasOwnProperty.call(row, f) ? row[f] : Object.prototype.hasOwnProperty.call(defaults, f) ? defaults[f] : undefined;
    if (x !== null && x !== undefined && isTime(f)) x = toIso(x);
    const nullable = val.kind === "union" && (val.members ?? []).some((m) => m.kind === "null");
    if (x === undefined) {
      if (val.isOptional === "optional") continue;
      if (nullable) x = null;
      else fail(`${table}.${f} is missing in the export`, "23502");
    }
    doc[f] = x;
  }
  return doc;
}

async function importOne(ctx: MutationCtx, source: string, spec: Spec, input: Row) {
  const row: Row = spec.transform ? spec.transform({ ...input }) : { ...input };
  const transcript = row.__transcript as Row | null | undefined;
  delete row.__transcript;
  for (const [from, to] of Object.entries(spec.micro ?? {})) {
    if (from in row) {
      row[to] = row[from] === null ? null : Math.round(Number(row[from]) * 1_000_000);
      delete row[from];
    }
  }
  const legacyKey = "legacy" in spec.key ? spec.key.legacy : null;
  const legacyId = legacyKey ? row[legacyKey] : null;
  // Foreign keys: Supabase ids → Convex ids. A self reference that isn't imported yet is filled in on the second pass.
  let unresolved = 0;
  for (const [field, target] of Object.entries(spec.refs ?? {})) {
    if (row[field] === null || row[field] === undefined) continue;
    const id = await mapRef(ctx, target, row[field]);
    if (id === null) {
      if (target !== spec.table) fail(`${source}: ${field} ${String(row[field])} has no imported ${target} row (import order?)`, "23503");
      unresolved++;
    }
    row[field] = id;
  }
  if (source === "private.video_job_links") {
    const job = await findLegacy(ctx, "video_jobs", row.job_id);
    if (!job) fail(`video_job_links: job ${String(row.job_id)} not imported`, "23503");
    await ctx.db.patch("video_jobs", job._id, { provider: String(row.provider), provider_job_id: String(row.provider_job_id) });
    return "patched";
  }
  const doc = shape(spec.table, { ...row, ...(legacyKey ? { legacy_id: legacyId === null ? null : String(legacyId) } : {}) }, spec.defaults ?? {});
  let existing: { _id: Id<TableNames> } | null = null;
  if (legacyKey) existing = await findLegacy(ctx, spec.table, legacyId);
  else {
    const { natural: keys, index } = spec.key as { natural: string[]; index?: string };
    if (keys.length === 0) existing = await ctx.db.query(spec.table).first();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the natural key index is named in SOURCES
    else existing = await (ctx.db.query(spec.table) as any).withIndex(index, (q: any) => keys.reduce((acc: any, k) => acc.eq(k, doc[k]), q)).first();
  }
  let id: Id<TableNames>;
  if (existing) {
    await ctx.db.patch(spec.table, existing._id as never, doc as never);
    id = existing._id;
  } else {
    id = await ctx.db.insert(spec.table, doc as never);
  }
  if (spec.table === "claude_jobs" && transcript) {
    const jobId = id as Id<"claude_jobs">;
    const t = await ctx.db.query("claude_transcripts").withIndex("by_job", (q) => q.eq("job_id", jobId)).unique();
    if (t) await ctx.db.patch("claude_transcripts", t._id, { json: JSON.stringify(transcript) });
    else await ctx.db.insert("claude_transcripts", { job_id: jobId, json: JSON.stringify(transcript) });
  }
  return existing ? (unresolved ? "patched_pending" : "patched") : unresolved ? "inserted_pending" : "inserted";
}

/** auth.users: Convex Auth user + password account. The account's hash is written only when the account is created. */
async function importAuthUser(ctx: MutationCtx, r: Row) {
  const email = String(r.email ?? "").trim().toLowerCase();
  if (!email) return "skipped";
  const confirmed = r.email_confirmed_at ?? r.confirmed_at ?? null;
  const legacyId = String(r.id);
  let user = (await findLegacy(ctx, "users", legacyId)) as Doc<"users"> | null;
  const outcome = user ? "patched" : "inserted";
  const fields = { email, legacy_id: legacyId, created_at: toIso(r.created_at) ?? undefined, ...(confirmed ? { emailVerificationTime: Date.parse(String(confirmed)) } : {}) };
  if (user) await ctx.db.patch("users", user._id, fields);
  else user = (await ctx.db.get(await ctx.db.insert("users", fields)))!;
  const hash = typeof r.encrypted_password === "string" && r.encrypted_password.length > 0 ? r.encrypted_password : null;
  const account = await ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", email)).unique();
  if (!account && hash) {
    await ctx.db.insert("authAccounts", { userId: user._id, provider: "password", providerAccountId: email, secret: hash, ...(confirmed ? { emailVerified: email } : {}) });
  } else if (account && confirmed && !account.emailVerified) {
    await ctx.db.patch("authAccounts", account._id, { emailVerified: email });
  }
  return outcome;
}

/** public.profiles merged into the user document. */
async function importProfile(ctx: MutationCtx, r: Row) {
  const user = (await findLegacy(ctx, "users", r.id)) as Doc<"users"> | null;
  if (!user) fail(`profiles: user ${String(r.id)} is not in auth.users`, "23503");
  const nullable = (x: unknown) => (x === undefined ? null : x);
  await ctx.db.patch("users", user._id, {
    email: user.email ?? (r.email ? String(r.email).toLowerCase() : undefined), full_name: nullable(r.full_name) as string | null, is_admin: Boolean(r.is_admin),
    unlimited: Boolean(r.unlimited), priority: Boolean(r.priority), stripe_customer_id: nullable(r.stripe_customer_id) as string | null,
    stripe_subscription_id: nullable(r.stripe_subscription_id) as string | null, epoch_mode: nullable(r.epoch_mode) as Doc<"users">["epoch_mode"],
    epoch_features: nullable(r.epoch_features) as Doc<"users">["epoch_features"], created_at: toIso(r.created_at) ?? user.created_at,
  });
  return "patched";
}

async function importBatch(ctx: MutationCtx, source: string, rows: Row[]) {
  const counts: Record<string, number> = {};
  for (const r of rows) {
    let outcome: string;
    if (source === "auth.users") outcome = await importAuthUser(ctx, r);
    else if (source === "public.profiles") outcome = await importProfile(ctx, r);
    else {
      const spec = SOURCES[source];
      if (!spec) fail(`no import mapping for ${source}`, "42P01");
      outcome = await importOne(ctx, source, spec, r);
    }
    counts[outcome] = (counts[outcome] ?? 0) + 1;
  }
  return counts;
}

const batchArgs = { source: v.string(), rows: v.array(v.any()) };

export const importRows = internalMutation({ args: batchArgs, handler: (ctx, a) => importBatch(ctx, a.source, a.rows as Row[]) });

/** The script's door during a cutover: only while ERA_MIGRATION_TOKEN is set on the deployment (unset it afterwards). */
export const importRowsWithToken = mutation({
  args: { ...batchArgs, token: v.string() },
  handler: async (ctx, a) => {
    const secret = process.env.ERA_MIGRATION_TOKEN;
    if (!secret || secret.length < 24 || !safeEqual(a.token, secret)) fail("forbidden", "42501");
    return importBatch(ctx, a.source, a.rows as Row[]);
  },
});

/** One page of a table's row count, to compare with `select count(*)` on Supabase after the import. */
export const countPage = mutation({
  args: { token: v.string(), table: v.string(), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, a) => {
    const secret = process.env.ERA_MIGRATION_TOKEN;
    if (!secret || secret.length < 24 || !safeEqual(a.token, secret)) fail("forbidden", "42501");
    if (!(a.table in schema.tables)) fail(`unknown table ${a.table}`, "42P01");
    const page = await ctx.db.query(a.table as TableNames).paginate({ numItems: 4000, cursor: a.cursor });
    return { n: page.page.length, cursor: page.continueCursor, done: page.isDone };
  },
});
