import { NextResponse } from "next/server";
import { corsHeaders, origin, preflight } from "@/lib/api-auth";
import { protectedResourceMetadata } from "@/lib/oauth";

/** Protected-resource metadata (RFC 9728) for /api/mcp, at the root and path-suffixed locations. */
export function GET() {
  return NextResponse.json(protectedResourceMetadata(origin()), { headers: { ...corsHeaders, "Cache-Control": "public, max-age=3600" } });
}
export const OPTIONS = preflight;
