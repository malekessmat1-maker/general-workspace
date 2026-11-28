import { v } from "convex/values";
import type { FunctionReference } from "convex/server";
import { internal } from "./_generated/api";
import { internalMutation, mutation, type MutationCtx } from "./_generated/server";
import { assertServerToken, fail } from "./lib/util";

/**
 * The server path that replaces Supabase's token-gated RPCs.
 *
 * Every server_* function is an internal Convex function (rpc/*.ts): clients can't call it. The Next.js server reaches
 * them through `gateway:call` with ERA_SERVER_TOKEN, exactly as it called `supabase.rpc(fn, { p_token, ...args })`
 * before; webhooks (http.ts) reach them through `internal.gateway.dispatch` without a token. The registry below is the
 * complete list (148): 135 from supabase/migrations, the three base-schema functions rebuilt from their call sites,
 * the seven premium-shot functions (rpc/premium.ts, Convex only), and server_mail_send (rpc/mail.ts); plus, Convex only,
 * teams (rpc/teams.ts), review links (rpc/review.ts), the public status page (rpc/status.ts), connected social accounts (rpc/social.ts) and AI
 * characters (rpc/characters.ts).
 */

type Kind = "mutation" | "query";
type Ref = FunctionReference<"mutation" | "query", "internal">;

export const RPCS: Record<string, [Kind, Ref]> = {
  // rpc/billing.ts
  server_billing_record_event: ["mutation", internal.rpc.billing.server_billing_record_event],
  server_billing_mark_event: ["mutation", internal.rpc.billing.server_billing_mark_event],
  server_billing_pending_events: ["mutation", internal.rpc.billing.server_billing_pending_events],
  server_billing_upsert_subscription: ["mutation", internal.rpc.billing.server_billing_upsert_subscription],
  server_billing_record_payment_failure: ["mutation", internal.rpc.billing.server_billing_record_payment_failure],
  server_billing_set_payment_method: ["mutation", internal.rpc.billing.server_billing_set_payment_method],
  server_billing_payment_dispute: ["mutation", internal.rpc.billing.server_billing_payment_dispute],
  server_billing_claim_notification: ["mutation", internal.rpc.billing.server_billing_claim_notification],
  server_billing_finish_notification: ["mutation", internal.rpc.billing.server_billing_finish_notification],
  server_billing_renewals_due: ["mutation", internal.rpc.billing.server_billing_renewals_due],
  server_billing_apply_payment: ["mutation", internal.rpc.billing.server_billing_apply_payment],
  server_billing_reverse_payment: ["mutation", internal.rpc.billing.server_billing_reverse_payment],
  server_billing_request_plan_change: ["mutation", internal.rpc.billing.server_billing_request_plan_change],
  server_billing_fail_plan_change: ["mutation", internal.rpc.billing.server_billing_fail_plan_change],
  server_billing_open_operation: ["mutation", internal.rpc.billing.server_billing_open_operation],
  server_billing_begin_submit: ["mutation", internal.rpc.billing.server_billing_begin_submit],
  server_billing_submission_outcome: ["mutation", internal.rpc.billing.server_billing_submission_outcome],
  server_billing_record_usage: ["mutation", internal.rpc.billing.server_billing_record_usage],
  server_billing_set_terminal: ["mutation", internal.rpc.billing.server_billing_set_terminal],
  server_billing_settle: ["mutation", internal.rpc.billing.server_billing_settle],
  server_billing_true_up: ["mutation", internal.rpc.billing.server_billing_true_up],
  server_billing_delivery_failed: ["mutation", internal.rpc.billing.server_billing_delivery_failed],
  server_billing_request_stop: ["mutation", internal.rpc.billing.server_billing_request_stop],
  server_billing_save_draft: ["mutation", internal.rpc.billing.server_billing_save_draft],
  server_billing_close_draft: ["mutation", internal.rpc.billing.server_billing_close_draft],
  server_billing_provider_today: ["mutation", internal.rpc.billing.server_billing_provider_today],
  server_billing_due: ["mutation", internal.rpc.billing.server_billing_due],
  server_billing_admin_overview: ["mutation", internal.rpc.billing.server_billing_admin_overview],
  server_billing_admin_set_controls: ["mutation", internal.rpc.billing.server_billing_admin_set_controls],
  server_billing_admin_adjust: ["mutation", internal.rpc.billing.server_billing_admin_adjust],
  server_billing_admin_resolve_incident: ["mutation", internal.rpc.billing.server_billing_admin_resolve_incident],
  server_billing_admin_resolve_shortfall: ["mutation", internal.rpc.billing.server_billing_admin_resolve_shortfall],
  server_billing_admin_freeze: ["mutation", internal.rpc.billing.server_billing_admin_freeze],
  server_billing_admin_unfreeze: ["mutation", internal.rpc.billing.server_billing_admin_unfreeze],
  server_billing_admin_release_unsent: ["mutation", internal.rpc.billing.server_billing_admin_release_unsent],
  server_billing_admin_settle_manual: ["mutation", internal.rpc.billing.server_billing_admin_settle_manual],
  server_billing_report_incident: ["mutation", internal.rpc.billing.server_billing_report_incident],
  server_billing_subscription_context: ["query", internal.rpc.billing.server_billing_subscription_context],
  server_billing_drafts: ["query", internal.rpc.billing.server_billing_drafts],
  server_billing_status: ["query", internal.rpc.billing.server_billing_status],
  server_billing_operation: ["query", internal.rpc.billing.server_billing_operation],
  server_billing_operation_by_job: ["query", internal.rpc.billing.server_billing_operation_by_job],
  server_billing_summary: ["query", internal.rpc.billing.server_billing_summary],
  server_billing_project_operations: ["query", internal.rpc.billing.server_billing_project_operations],
  server_billing_chat_projects: ["query", internal.rpc.billing.server_billing_chat_projects],
  server_billing_project_refs: ["query", internal.rpc.billing.server_billing_project_refs],
  server_billing_ledger: ["query", internal.rpc.billing.server_billing_ledger],
  server_billing_check_invariants: ["query", internal.rpc.billing.server_billing_check_invariants],
  // rpc/claude.ts
  server_claude_start_job: ["mutation", internal.rpc.claude.server_claude_start_job],
  server_claude_finish_job: ["mutation", internal.rpc.claude.server_claude_finish_job],
  server_claude_claim_queued: ["mutation", internal.rpc.claude.server_claude_claim_queued],
  server_claude_wallet: ["mutation", internal.rpc.claude.server_claude_wallet],
  server_claude_governor: ["mutation", internal.rpc.claude.server_claude_governor],
  server_claude_grant_plan: ["mutation", internal.rpc.claude.server_claude_grant_plan],
  server_claude_revoke_payment: ["mutation", internal.rpc.claude.server_claude_revoke_payment],
  server_claude_admin_set_ceiling: ["mutation", internal.rpc.claude.server_claude_admin_set_ceiling],
  server_claude_admin_adjust: ["mutation", internal.rpc.claude.server_claude_admin_adjust],
  server_claude_admin_cancel_job: ["mutation", internal.rpc.claude.server_claude_admin_cancel_job],
  server_claude_admin_overview: ["mutation", internal.rpc.claude.server_claude_admin_overview],
  server_claude_byok_save: ["mutation", internal.rpc.claude.server_claude_byok_save],
  server_claude_byok_delete: ["mutation", internal.rpc.claude.server_claude_byok_delete],
  server_claude_byok_get: ["mutation", internal.rpc.claude.server_claude_byok_get],
  server_create_project: ["mutation", internal.rpc.claude.server_create_project],
  server_claude_transcript_begin: ["mutation", internal.rpc.claude.server_claude_transcript_begin],
  server_claude_transcript_sandbox: ["mutation", internal.rpc.claude.server_claude_transcript_sandbox],
  server_claude_transcript_finish: ["mutation", internal.rpc.claude.server_claude_transcript_finish],
  server_claude_admin_set_transcriber_snapshot: ["mutation", internal.rpc.claude.server_claude_admin_set_transcriber_snapshot],
  server_claude_set_previews: ["mutation", internal.rpc.claude.server_claude_set_previews],
  server_claude_cost_per_export: ["mutation", internal.rpc.claude.server_claude_cost_per_export],
  server_claude_render_begin: ["mutation", internal.rpc.claude.server_claude_render_begin],
  server_claude_render_sandbox: ["mutation", internal.rpc.claude.server_claude_render_sandbox],
  server_claude_render_progress: ["mutation", internal.rpc.claude.server_claude_render_progress],
  server_claude_render_finish: ["mutation", internal.rpc.claude.server_claude_render_finish],
  server_claude_render_sweep: ["mutation", internal.rpc.claude.server_claude_render_sweep],
  server_claude_admin_set_renderer_snapshot: ["mutation", internal.rpc.claude.server_claude_admin_set_renderer_snapshot],
  server_claude_job: ["query", internal.rpc.claude.server_claude_job],
  server_claude_thread: ["query", internal.rpc.claude.server_claude_thread],
  server_claude_chats: ["query", internal.rpc.claude.server_claude_chats],
  // rpc/removal.ts
  server_claude_chat_remove: ["mutation", internal.rpc.removal.server_claude_chat_remove],
  server_account_remove: ["mutation", internal.rpc.removal.server_account_remove],
  server_claude_history: ["query", internal.rpc.claude.server_claude_history],
  server_claude_transcript_media: ["query", internal.rpc.claude.server_claude_transcript_media],
  server_claude_job_transcript: ["query", internal.rpc.claude.server_claude_job_transcript],
  server_claude_transcriber_snapshot: ["query", internal.rpc.claude.server_claude_transcriber_snapshot],
  server_claude_render_media: ["query", internal.rpc.claude.server_claude_render_media],
  server_claude_render_get: ["query", internal.rpc.claude.server_claude_render_get],
  server_claude_render_for_job: ["query", internal.rpc.claude.server_claude_render_for_job],
  server_claude_renderer_snapshot: ["query", internal.rpc.claude.server_claude_renderer_snapshot],
  // rpc/epoch.ts
  server_epoch_set_mode: ["mutation", internal.rpc.epoch.server_epoch_set_mode],
  server_epoch_record_run: ["mutation", internal.rpc.epoch.server_epoch_record_run],
  server_epoch_mark_final: ["mutation", internal.rpc.epoch.server_epoch_mark_final],
  server_epoch_summary: ["mutation", internal.rpc.epoch.server_epoch_summary],
  server_epoch_set_features: ["mutation", internal.rpc.epoch.server_epoch_set_features],
  server_brand_kit_set: ["mutation", internal.rpc.epoch.server_brand_kit_set],
  server_epoch_gen_start: ["mutation", internal.rpc.epoch.server_epoch_gen_start],
  server_epoch_gen_submitted: ["mutation", internal.rpc.epoch.server_epoch_gen_submitted],
  server_epoch_gen_finish: ["mutation", internal.rpc.epoch.server_epoch_gen_finish],
  server_epoch_gen_progress: ["mutation", internal.rpc.epoch.server_epoch_gen_progress],
  server_epoch_gen_event: ["mutation", internal.rpc.epoch.server_epoch_gen_event],
  server_epoch_prune_events: ["mutation", internal.rpc.epoch.server_epoch_prune_events],
  server_epoch_mode: ["query", internal.rpc.epoch.server_epoch_mode],
  server_epoch_run: ["query", internal.rpc.epoch.server_epoch_run],
  server_epoch_user: ["query", internal.rpc.epoch.server_epoch_user],
  server_brand_kit_get: ["query", internal.rpc.epoch.server_brand_kit_get],
  server_epoch_gen_get: ["query", internal.rpc.epoch.server_epoch_gen_get],
  server_epoch_gen_list: ["query", internal.rpc.epoch.server_epoch_gen_list],
  // rpc/mail.ts (email for the Cloudflare Worker, sent by a Convex action)
  server_mail_send: ["mutation", internal.rpc.mail.server_mail_send],
  // rpc/premium.ts
  server_premium_start: ["mutation", internal.rpc.premium.server_premium_start],
  server_premium_submitted: ["mutation", internal.rpc.premium.server_premium_submitted],
  server_premium_touch: ["mutation", internal.rpc.premium.server_premium_touch],
  server_premium_finish: ["mutation", internal.rpc.premium.server_premium_finish],
  server_premium_get: ["query", internal.rpc.premium.server_premium_get],
  server_premium_list: ["query", internal.rpc.premium.server_premium_list],
  server_premium_spend: ["query", internal.rpc.premium.server_premium_spend],
  server_premium_sweep_claim: ["mutation", internal.rpc.premium.server_premium_sweep_claim],
  server_premium_open: ["query", internal.rpc.premium.server_premium_open],
  // rpc/kashier.ts
  server_billing_kashier_checkout_create: ["mutation", internal.rpc.kashier.server_billing_kashier_checkout_create],
  server_billing_kashier_checkout_paid: ["mutation", internal.rpc.kashier.server_billing_kashier_checkout_paid],
  server_billing_kashier_card_save: ["mutation", internal.rpc.kashier.server_billing_kashier_card_save],
  server_billing_kashier_renewal_begin: ["mutation", internal.rpc.kashier.server_billing_kashier_renewal_begin],
  server_billing_kashier_renewal_finish: ["mutation", internal.rpc.kashier.server_billing_kashier_renewal_finish],
  server_billing_kashier_checkout: ["query", internal.rpc.kashier.server_billing_kashier_checkout],
  server_billing_kashier_card: ["query", internal.rpc.kashier.server_billing_kashier_card],
  server_billing_kashier_due: ["query", internal.rpc.kashier.server_billing_kashier_due],
  server_billing_kashier_open_attempt: ["query", internal.rpc.kashier.server_billing_kashier_open_attempt],
  server_billing_kashier_renewal: ["query", internal.rpc.kashier.server_billing_kashier_renewal],
  // rpc/legacy.ts
  server_video_job_create: ["mutation", internal.rpc.legacy.server_video_job_create],
  server_video_job_transition: ["mutation", internal.rpc.legacy.server_video_job_transition],
  server_video_job_refund: ["mutation", internal.rpc.legacy.server_video_job_refund],
  server_video_webhook_seen: ["mutation", internal.rpc.legacy.server_video_webhook_seen],
  server_project_rename: ["mutation", internal.rpc.legacy.server_project_rename],
  server_project_update_prompt: ["mutation", internal.rpc.legacy.server_project_update_prompt],
  server_project_remove: ["mutation", internal.rpc.legacy.server_project_remove],
  server_create_api_key: ["mutation", internal.rpc.legacy.server_create_api_key],
  server_resolve_api_key: ["mutation", internal.rpc.legacy.server_resolve_api_key],
  server_record_purchase: ["mutation", internal.rpc.legacy.server_record_purchase],
  server_auto_refill_save: ["mutation", internal.rpc.legacy.server_auto_refill_save],
  server_auto_refill_set_active: ["mutation", internal.rpc.legacy.server_auto_refill_set_active],
  server_auto_refill_claim: ["mutation", internal.rpc.legacy.server_auto_refill_claim],
  server_auto_refill_finish: ["mutation", internal.rpc.legacy.server_auto_refill_finish],
  server_video_job_get: ["query", internal.rpc.legacy.server_video_job_get],
  server_video_job_by_provider: ["query", internal.rpc.legacy.server_video_job_by_provider],
  server_video_jobs_for_project: ["query", internal.rpc.legacy.server_video_jobs_for_project],
  server_video_jobs_due: ["query", internal.rpc.legacy.server_video_jobs_due],
  server_video_jobs_stale: ["query", internal.rpc.legacy.server_video_jobs_stale],
  server_video_jobs_attention: ["query", internal.rpc.legacy.server_video_jobs_attention],
  server_list_projects_live: ["query", internal.rpc.legacy.server_list_projects_live],
  server_project_live: ["query", internal.rpc.legacy.server_project_live],
  server_api_entitled: ["query", internal.rpc.legacy.server_api_entitled],
  server_auto_refill_status: ["query", internal.rpc.legacy.server_auto_refill_status],
  // rpc/teams.ts (teams for brands and agencies)
  server_team_get: ["query", internal.rpc.teams.server_team_get],
  server_team_create: ["mutation", internal.rpc.teams.server_team_create],
  server_team_rename: ["mutation", internal.rpc.teams.server_team_rename],
  server_team_invite: ["mutation", internal.rpc.teams.server_team_invite],
  server_team_accept: ["mutation", internal.rpc.teams.server_team_accept],
  server_team_set_role: ["mutation", internal.rpc.teams.server_team_set_role],
  server_team_remove: ["mutation", internal.rpc.teams.server_team_remove],
  server_team_settings: ["mutation", internal.rpc.teams.server_team_settings],
  server_team_brand: ["mutation", internal.rpc.teams.server_team_brand],
  server_team_activity: ["query", internal.rpc.teams.server_team_activity],
  server_team_rules_for: ["query", internal.rpc.teams.server_team_rules_for],
  server_team_training_locked: ["query", internal.rpc.teams.server_team_training_locked],
  server_team_export: ["query", internal.rpc.teams.server_team_export],
  server_team_delete: ["mutation", internal.rpc.teams.server_team_delete],
  // rpc/review.ts (review links)
  server_review_create: ["mutation", internal.rpc.review.server_review_create],
  server_review_add_version: ["mutation", internal.rpc.review.server_review_add_version],
  server_review_update: ["mutation", internal.rpc.review.server_review_update],
  server_review_delete: ["mutation", internal.rpc.review.server_review_delete],
  server_review_list: ["query", internal.rpc.review.server_review_list],
  server_review_manage_get: ["query", internal.rpc.review.server_review_manage_get],
  server_review_open: ["query", internal.rpc.review.server_review_open],
  server_review_password_failed: ["mutation", internal.rpc.review.server_review_password_failed],
  server_review_comments: ["query", internal.rpc.review.server_review_comments],
  server_review_comment_add: ["mutation", internal.rpc.review.server_review_comment_add],
  server_review_comment_resolve: ["mutation", internal.rpc.review.server_review_comment_resolve],
  server_review_comment_delete: ["mutation", internal.rpc.review.server_review_comment_delete],
  server_review_decide: ["mutation", internal.rpc.review.server_review_decide],
  // rpc/status.ts (public status page)
  server_status_record: ["mutation", internal.rpc.status.server_status_record],
  server_status_nightly: ["mutation", internal.rpc.status.server_status_nightly],
  server_status_get: ["query", internal.rpc.status.server_status_get],
  // rpc/characters.ts (AI characters and their consent, Convex only)
  server_character_create: ["mutation", internal.rpc.characters.server_character_create],
  server_character_get: ["query", internal.rpc.characters.server_character_get],
  server_character_list: ["query", internal.rpc.characters.server_character_list],
  server_character_revoke: ["mutation", internal.rpc.characters.server_character_revoke],
  // rpc/social.ts (connected YouTube / TikTok / Twitch / Instagram accounts and posts)
  server_social_list: ["query", internal.rpc.social.server_social_list],
  server_social_tokens: ["query", internal.rpc.social.server_social_tokens],
  server_social_save: ["mutation", internal.rpc.social.server_social_save],
  server_social_delete: ["mutation", internal.rpc.social.server_social_delete],
  server_social_post_create: ["mutation", internal.rpc.social.server_social_post_create],
  server_social_post_update: ["mutation", internal.rpc.social.server_social_post_update],
  server_social_due: ["mutation", internal.rpc.social.server_social_due],
};

export async function runRpc(ctx: MutationCtx, fn: string, args: Record<string, unknown>): Promise<unknown> {
  const entry = Object.prototype.hasOwnProperty.call(RPCS, fn) ? RPCS[fn] : undefined;
  if (!entry) fail(`unknown function ${fn}`, "42883");
  const { p_token, ...rest } = args ?? {};
  void p_token;
  // undefined is not a Convex value: drop missing keys (the functions treat missing and null alike)
  const clean = Object.fromEntries(Object.entries(rest).filter(([, x]) => x !== undefined));
  const [kind, ref] = entry;
  const out = kind === "query"
    ? await ctx.runQuery(ref as FunctionReference<"query", "internal">, clean)
    : await ctx.runMutation(ref as FunctionReference<"mutation", "internal">, clean);
  return publicUserIds(ctx, fn === "server_resolve_api_key" ? { user_id: out } : out).then((x) =>
    fn === "server_resolve_api_key" ? (x as { user_id: unknown }).user_id : (x ?? null));
}

/**
 * At the RPC boundary a customer is identified by their uuid, as in Supabase (every account has one: the Supabase id
 * for imported accounts, a new uuid for new ones). Internally documents reference Convex ids; every `user_id` in a
 * result is translated back, so the app, provider metadata and storage keys keep seeing the same ids as before.
 */
async function publicUserIds(ctx: MutationCtx, value: unknown): Promise<unknown> {
  const cache = new Map<string, string>();
  const uuid = async (id: string) => {
    if (!cache.has(id)) {
      const norm = ctx.db.normalizeId("users", id);
      const u = norm ? await ctx.db.get(norm) : null;
      cache.set(id, u?.legacy_id ?? id);
    }
    return cache.get(id)!;
  };
  const walk = async (x: unknown): Promise<unknown> => {
    if (Array.isArray(x)) return Promise.all(x.map(walk));
    if (x === null || typeof x !== "object" || x instanceof ArrayBuffer) return x;
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(x)) out[k] = k === "user_id" && typeof val === "string" ? await uuid(val) : await walk(val);
    return out;
  };
  return walk(value);
}

/** Public entry for the Next.js server: `convex.mutation(api.gateway.call, { token, fn, args })`. */
export const call = mutation({
  args: { token: v.string(), fn: v.string(), args: v.optional(v.any()) },
  handler: async (ctx, a) => {
    await assertServerToken(a.token);
    return runRpc(ctx, a.fn, (a.args ?? {}) as Record<string, unknown>);
  },
});

/** Same dispatch for Convex's own actions (webhooks), which are already trusted. */
export const dispatch = internalMutation({
  args: { fn: v.string(), args: v.optional(v.any()) },
  handler: async (ctx, a) => runRpc(ctx, a.fn, (a.args ?? {}) as Record<string, unknown>),
});
