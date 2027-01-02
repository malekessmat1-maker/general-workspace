import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  API_LOCKED_MESSAGE,
  apiUser,
  corsHeaders,
  origin,
  preflight,
} from "@/lib/api-auth";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { mcpEnabled } from "@/lib/api-keys";
import { limit } from "@/lib/http";
import {
  badVersionHeader,
  handleMessage,
  rpcError,
  toolResult,
  wwwAuthenticate,
  type McpReply,
} from "@/lib/mcp/protocol";
import { MCP_INSTRUCTIONS, TOOLS, runTool } from "@/lib/mcp/tools";

/**
 * Era AI MCP server — Streamable HTTP (JSON-RPC 2.0 over POST, one JSON answer per request; no server stream).
 * Works with Claude (web, desktop, Code), ChatGPT (developer mode / apps), Cursor, VS Code, Windsurf, n8n and any MCP
 * client. Auth: OAuth 2.1 sign-in (discovered from the 401's WWW-Authenticate: RFC 9728 → RFC 8414, dynamic client
 * registration, PKCE) or an API key sent as `Authorization: Bearer era_sk_…`.
 * Specs: https://modelcontextprotocol.io/specification (2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05).
 */

export const maxDuration = 300;

const reply = (r: McpReply, extra: Record<string, string> = {}) =>
  r.body === null
    ? new NextResponse(null, {
        status: r.status,
        headers: { ...corsHeaders, ...r.headers, ...extra },
      })
    : NextResponse.json(r.body, {
        status: r.status,
        headers: {
          ...corsHeaders,
          "Cache-Control": "no-store",
          ...r.headers,
          ...extra,
        },
      });

export async function POST(req: Request) {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  const limited = limit(req, "mcp", 120);
  if (limited) return limited;
  if (badVersionHeader(req.headers.get("mcp-protocol-version")))
    return reply(
      rpcError(null, -32600, "Unsupported MCP-Protocol-Version", 400),
    );

  const userId = await apiUser(req);
  if (!userId) {
    const sentToken = /^Bearer\s+\S+/i.test(
      req.headers.get("authorization") ?? "",
    );
    return reply(
      rpcError(
        null,
        -32001,
        "Unauthorized: sign in with your Era AI account, or send an API key from Settings → API & integrations.",
        401,
      ),
      {
        "WWW-Authenticate": wwwAuthenticate(origin(), sentToken),
      },
    );
  }

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > 1_000_000)
      return reply(rpcError(null, -32600, "Request too large", 413));
    raw = JSON.parse(text);
  } catch {
    return reply(rpcError(null, -32700, "Parse error", 400));
  }

  // Discovery (initialize, tools/list) always works so apps can connect; running tools needs the plan that includes it.
  let allowed: boolean | null = null;
  const r = await handleMessage(
    {
      tools: TOOLS,
      instructions: MCP_INSTRUCTIONS,
      serverInfo: { name: "era-ai", title: "Era AI", version: "2.0.0" },
      newSessionId: () => randomUUID(),
      call: async (name, args) => {
        allowed ??= await apiFeatureAllowed(userId, "assistant");
        if (!allowed)
          return TOOLS.some((t) => t.name === name)
            ? toolResult(API_LOCKED_MESSAGE("assistant"), true)
            : null;
        return runTool(userId, name, args);
      },
    },
    raw,
  );
  return reply(r);
}

/** No server-initiated stream: each POST is answered directly (the spec's 405 for GET). */
export async function GET() {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  return new NextResponse("Method Not Allowed", {
    status: 405,
    headers: { ...corsHeaders, Allow: "POST, DELETE, OPTIONS" },
  });
}

/** Ending a session: nothing is kept per session, so it is always accepted. */
export async function DELETE() {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export const OPTIONS = preflight;
