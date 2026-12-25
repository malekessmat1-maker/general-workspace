import { NextResponse } from "next/server";
import { corsHeaders, oauthSecret, preflight } from "@/lib/api-auth";
import { limit, readJson } from "@/lib/http";
import { registerClient } from "@/lib/oauth";

/** Dynamic client registration (RFC 7591). Stateless: the client id is a signed record. */
export async function POST(req: Request) {
  const limited = limit(req, "oauth-register", 20);
  if (limited) return limited;
  const secret = oauthSecret();
  if (!secret) return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503, headers: corsHeaders });
  let body: Record<string, unknown>;
  try {
    body = (await readJson(req, 8_000)) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400, headers: corsHeaders });
  }
  const result = registerClient(secret, body ?? {});
  if ("error" in result) return NextResponse.json({ error: result.error, error_description: "redirect_uris must be https, http on localhost, or an app link such as cursor://." }, { status: 400, headers: corsHeaders });
  return NextResponse.json(result.client, { status: 201, headers: corsHeaders });
}
export const OPTIONS = preflight;
