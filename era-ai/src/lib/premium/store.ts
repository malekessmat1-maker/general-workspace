import type { PremiumShot, ShotSpend, ShotStartResult, ShotStore } from "./jobs.ts";

type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;

/** Premium shots on Convex: every call is a token-gated server_premium_* function (convex/rpc/premium.ts). */
export function createShotStore(rpc: Rpc): ShotStore {
  return {
    async claimSweep(token) {
      return (await rpc<boolean>("server_premium_sweep_claim", { p_sweep_token: token })) === true;
    },
    async open(limit) {
      return (await rpc<PremiumShot[] | null>("server_premium_open", { p_limit: limit })) ?? [];
    },
    start(a) {
      return rpc<ShotStartResult>("server_premium_start", {
        p_user_id: a.userId, p_tier: a.tier, p_model: a.model, p_prompt: a.prompt, p_image_key: a.imageKey, p_aspect: a.aspect, p_duration_s: a.durationS,
        p_cost_usd: a.costUsd, p_daily_cap_usd: a.dailyCapUsd, p_monthly_cap_usd: a.monthlyCapUsd, p_client_request_id: a.requestId,
        p_preset: a.preset, p_template: a.template,
      });
    },
    async submitted(id, s) {
      await rpc("server_premium_submitted", { p_id: id, p_provider_request_id: s.requestId, p_status_url: s.statusUrl, p_response_url: s.responseUrl });
    },
    async touch(id, updatedAt) {
      return (await rpc<boolean>("server_premium_touch", { p_id: id, p_updated_at: updatedAt })) === true;
    },
    finish(id, status, result, error) {
      return rpc<PremiumShot | null>("server_premium_finish", { p_id: id, p_status: status, p_result_key: result?.key ?? null, p_result_bytes: result?.bytes ?? null, p_error: error });
    },
    get(id, userId) {
      return rpc<PremiumShot | null>("server_premium_get", { p_user_id: userId, p_id: id });
    },
    async list(userId, limit = 20) {
      return (await rpc<PremiumShot[] | null>("server_premium_list", { p_user_id: userId, p_limit: limit })) ?? [];
    },
    spend() {
      return rpc<ShotSpend>("server_premium_spend", {});
    },
  };
}
