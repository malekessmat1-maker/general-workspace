import { NextResponse } from "next/server";
import { API_LOCKED_MESSAGE, corsHeaders, oauthSecret, preflight } from "@/lib/api-auth";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { newApiKey } from "@/lib/api-keys";
import { limit } from "@/lib/http";
import { checkClientSecret, readClient, redeemCode } from "@/lib/oauth";
import { serverRpc } from "@/lib/supabase/server";

const err = (error: string, description: string, status = 400) =>
  NextResponse.json({ error, error_description: description }, { status, headers: { ...corsHeaders, "Cache-Control": "no-store" } });

/**
 * Token endpoint: exchanges a one-time code (with its PKCE verifier) for an
 * access token. The token is a normal Era API key named after the app, so the
 * customer can revoke it in Settings → API & integrations.
 */
export async function POST(req: Request) {
  const limited = limit(req, "oauth-token", 30);
  if (limited) return limited;
  const secret = oauthSecret();
  if (!secret) return err("temporarily_unavailable", "Try again later.", 503);

  let p: URLSearchParams;
  try {
    const type = req.headers.get("content-type") ?? "";
    const raw = await req.text();
    if (raw.length > 8_000) return err("invalid_request", "Request too large.");
    p = type.includes("application/json") ? new URLSearchParams(Object.entries(JSON.parse(raw) as Record<string, string>)) : new URLSearchParams(raw);
  } catch {
    return err("invalid_request", "Unreadable request.");
  }

  // Client credentials may come in the body or as HTTP Basic.
  let clientId = p.get("client_id");
  let secretGiven = p.get("client_secret");
  const basic = req.headers.get("authorization");
  if (basic?.startsWith("Basic ")) {
    const [id, sec] = Buffer.from(basic.slice(6), "base64").toString().split(":");
    clientId = decodeURIComponent(id ?? "");
    secretGiven = decodeURIComponent(sec ?? "");
  }

  if (p.get("grant_type") !== "authorization_code") return err("unsupported_grant_type", "Only authorization_code is supported.");
  const client = readClient(secret, clientId);
  if (!client || !clientId) return err("invalid_client", "Unknown client.", 401);
  if (client.a !== "none" && !checkClientSecret(secret, clientId, secretGiven)) return err("invalid_client", "Bad client credentials.", 401);

  const redirectUri = p.get("redirect_uri") ?? "";
  const grant = redeemCode(secret, p.get("code"), { clientId, redirectUri, codeVerifier: p.get("code_verifier") });
  if (!grant) return err("invalid_grant", "The code is invalid, expired, or doesn't match.");

  // Codes are single-use.
  const first = await serverRpc<boolean>("server_video_webhook_seen", { p_event_id: `oauth-code:${grant.nonce}` }).catch(() => false);
  if (!first) return err("invalid_grant", "This code has already been used.");

  if (!(await apiFeatureAllowed(grant.userId, "assistant"))) return err("access_denied", API_LOCKED_MESSAGE("assistant"), 403);

  const { key, prefix, hash } = newApiKey();
  try {
    await serverRpc("server_create_api_key", { p_user_id: grant.userId, p_name: `${client.n} (connected app)`.slice(0, 60), p_prefix: prefix, p_hash: hash });
  } catch {
    return err("invalid_request", "You already have 10 active keys. Revoke one in Era AI → Settings → API & integrations and try again.");
  }
  return NextResponse.json({ access_token: key, token_type: "Bearer", scope: "videos" }, { headers: { ...corsHeaders, "Cache-Control": "no-store", Pragma: "no-cache" } });
}
export const OPTIONS = preflight;
