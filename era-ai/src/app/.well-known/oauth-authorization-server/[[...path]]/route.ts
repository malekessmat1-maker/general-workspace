import { NextResponse } from "next/server";
import { corsHeaders, origin, preflight } from "@/lib/api-auth";
import { authorizationServerMetadata } from "@/lib/oauth";

/** OAuth authorisation-server metadata (RFC 8414) for apps connecting to the MCP server, at the root and path-suffixed (/api/mcp) locations. */
export function GET() {
  return NextResponse.json(authorizationServerMetadata(origin()), { headers: { ...corsHeaders, "Cache-Control": "public, max-age=3600" } });
}
export const OPTIONS = preflight;
