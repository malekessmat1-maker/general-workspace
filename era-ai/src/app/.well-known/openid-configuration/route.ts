import { NextResponse } from "next/server";
import { corsHeaders, origin, preflight } from "@/lib/api-auth";
import { authorizationServerMetadata } from "@/lib/oauth";

/** Some MCP clients look for OpenID discovery first: the same OAuth metadata (sign-in only, no ID tokens). */
export function GET() {
  return NextResponse.json(authorizationServerMetadata(origin()), { headers: { ...corsHeaders, "Cache-Control": "public, max-age=3600" } });
}
export const OPTIONS = preflight;
