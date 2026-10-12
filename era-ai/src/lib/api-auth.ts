import "server-only";
import { createHmac } from "node:crypto";
import { hashApiKey } from "@/lib/api-keys";
import { serverRpc } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/video/config";

/** Resolves `Authorization: Bearer era_sk_…` to a user id (API keys and connected apps). */
export async function apiUser(req: Request): Promise<string | null> {
  const auth = req.headers.get("authorization") ?? "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!key.startsWith("era_sk_") || key.length > 200) return null;
  return serverRpc<string | null>("server_resolve_api_key", { p_hash: hashApiKey(key) }).catch(() => null);
}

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
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id, Idempotency-Key",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

export const preflight = () => new Response(null, { status: 204, headers: corsHeaders });
