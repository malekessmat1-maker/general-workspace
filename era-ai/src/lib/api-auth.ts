import "server-only";
import { createHmac } from "node:crypto";
import { hashApiKey } from "@/lib/api-keys";
import { serverRpc } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/site";

/** Resolves `Authorization: Bearer era_sk_…` to a user id (API keys and connected apps). */
export async function apiUser(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization") ?? "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!key.startsWith("era_sk_") || key.length > 200) return null;
  return serverRpc<string | null>("server_resolve_api_key", { p_hash: hashApiKey(key) }).catch(() => null);
}

/**
 * LEGACY entitlement (before the 2026-11 pricing): admins, unlimited accounts, the one-time API access unlock and the
 * retired Sequence/Feature/Studio packs. Plan-based access is added on top in lib/plan-access.ts (apiFeatureAllowed);
 * call that, not this, to gate a route.
 */
export async function apiEntitled(userId: string): Promise<boolean> {
  return serverRpc<boolean>("server_api_entitled", { p_user_id: userId }).catch(() => false);
}

/** Why a key or connected app was refused: making videos from an AI assistant needs Sequence; the developer API needs Feature. */
export const API_LOCKED_MESSAGE = (feature: "assistant" | "api" = "api") =>
  feature === "assistant"
    ? `Making videos from your AI assistant is included with the Sequence plan and above. Upgrade at ${siteUrl()}/pricing to connect it.`
    : `The developer API and API keys are included with the Feature plan and above. Upgrade at ${siteUrl()}/pricing to use them.`;

/** Signing secret for OAuth client ids and codes (derived from ERA_SERVER_TOKEN unless set). */
export function oauthSecret(): string {
  if (process.env.ERA_OAUTH_SECRET) return process.env.ERA_OAUTH_SECRET;
  const token = process.env.ERA_SERVER_TOKEN ?? "";
  return token ? createHmac("sha256", token).update("era-oauth-v1").digest("hex") : "";
}

export const origin = () => siteUrl();

/** Public, cookie-less endpoints (MCP, REST, OAuth) can be called from any origin. */
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID, Idempotency-Key",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

export const preflight = () => new Response(null, { status: 204, headers: corsHeaders });
