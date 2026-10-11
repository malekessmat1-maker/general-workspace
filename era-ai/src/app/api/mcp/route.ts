import { NextResponse } from "next/server";
import { looks } from "@/content/looks";
import { hashApiKey, mcpEnabled } from "@/lib/api-keys";
import { GENERATE_CREDITS_PER_SECOND, GENERATE_DURATIONS, generateCredits } from "@/lib/credits";
import { limit } from "@/lib/http";
import { createProject, projectInputSchema } from "@/lib/projects";
import { serverRpc } from "@/lib/supabase/server";

/**
 * Era AI MCP server — stateless Streamable HTTP (JSON-RPC 2.0 over POST).
 * UNPUBLISHED: disabled unless MCP_ENABLED=true, not linked from the site and
 * not listed in any registry. Auth: `Authorization: Bearer era_sk_…` (Settings → API).
 * Spec: https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
 */

const PROTOCOL_VERSION = "2025-06-18";

type RpcRequest = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const tools = [
  {
    name: "get_account",
    description: "Show the connected Era AI account: credit balance, plan and Priority status.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "list_looks",
    description: "List Era's motion-graphics looks (visual styles) with their ids, for use in create_video.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "estimate_credits",
    description: `Credits needed to generate a video of a given length (${GENERATE_CREDITS_PER_SECOND} credits per second).`,
    inputSchema: {
      type: "object",
      properties: { duration_seconds: { type: "integer", enum: [...GENERATE_DURATIONS] } },
      required: ["duration_seconds"],
      additionalProperties: false,
    },
  },
  {
    name: "create_video",
    description: "Queue a new motion-graphics video generated from a prompt. Spends credits from the account. Returns a project reference.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", minLength: 3, maxLength: 4000, description: "What the video should be about, tone, structure, any script." },
        look_id: { type: "string", enum: looks.map((l) => l.id), description: "Optional look id from list_looks." },
        aspect: { type: "string", enum: ["9:16", "16:9", "1:1", "4:5"], default: "9:16" },
        duration_seconds: { type: "integer", enum: [...GENERATE_DURATIONS], default: 15 },
        title: { type: "string", maxLength: 140 },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
  },
  {
    name: "list_projects",
    description: "List the account's recent projects with status (queued, in_production, delivered, cancelled) and delivery links.",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50, default: 10 } }, additionalProperties: false },
  },
  {
    name: "get_project",
    description: "Get one project's status and delivery link by reference, e.g. ERA-ABC123.",
    inputSchema: { type: "object", properties: { ref: { type: "string" } }, required: ["ref"], additionalProperties: false },
  },
] as const;

const text = (value: unknown, isError = false) => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

async function callTool(userId: string, name: string, args: Record<string, unknown>) {
  switch (name) {
    case "get_account": {
      const s = await serverRpc<{ email: string; unlimited: boolean; priority: boolean; balance: number }>("server_user_summary", { p_user_id: userId });
      return text({ email: s.email, credits: s.unlimited ? "unlimited" : s.balance, priority: s.priority });
    }
    case "list_looks":
      return text(looks.map(({ id, name, vibe, bestFor }) => ({ id, name, vibe, best_for: bestFor })));
    case "estimate_credits": {
      const seconds = Number(args.duration_seconds);
      if (!(GENERATE_DURATIONS as readonly number[]).includes(seconds)) return text(`duration_seconds must be one of ${GENERATE_DURATIONS.join(", ")}`, true);
      return text({ duration_seconds: seconds, credits: generateCredits(seconds) });
    }
    case "create_video": {
      const parsed = projectInputSchema.safeParse({
        mode: "generate",
        prompt: args.prompt,
        title: args.title,
        lookId: args.look_id ?? null,
        aspect: args.aspect ?? "9:16",
        durationSeconds: args.duration_seconds ?? 15,
        files: [],
      });
      if (!parsed.success) return text(parsed.error.issues[0]?.message ?? "Invalid arguments", true);
      const s = await serverRpc<{ email: string }>("server_user_summary", { p_user_id: userId });
      const result = await createProject({ id: userId, email: s.email }, parsed.data);
      if (!result.ok) return text(result.error, true);
      return text({ ref: result.ref, status: "queued", credits_spent: result.credits, credits_remaining: result.balance ?? "unlimited" });
    }
    case "list_projects": {
      const max = Math.min(50, Math.max(1, Number(args.limit ?? 10)));
      return text(await serverRpc("server_list_projects", { p_user_id: userId, p_limit: max }));
    }
    case "get_project": {
      const all = await serverRpc<{ ref: string }[]>("server_list_projects", { p_user_id: userId, p_limit: 100 });
      const p = all.find((x) => x.ref === String(args.ref ?? "").toUpperCase());
      return p ? text(p) : text("Project not found on this account.", true);
    }
    default:
      return null;
  }
}

function rpcError(id: RpcRequest["id"], code: number, message: string, status = 200) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status });
}

export async function POST(req: Request) {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  const limited = limit(req, "mcp", 60);
  if (limited) return limited;

  const auth = req.headers.get("authorization") ?? "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const userId = key.startsWith("era_sk_") ? await serverRpc<string | null>("server_resolve_api_key", { p_hash: hashApiKey(key) }).catch(() => null) : null;
  if (!userId) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized: create an API key in Era AI → Settings → API & integrations." } },
      { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="era-ai"' } },
    );
  }

  let msg: RpcRequest;
  try {
    msg = (await req.json()) as RpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }
  if (Array.isArray(msg)) return rpcError(null, -32600, "Batching is not supported", 400);

  // Notifications (no id) get 202 Accepted with no body.
  if (msg.id === undefined || msg.id === null) return new NextResponse(null, { status: 202 });

  switch (msg.method) {
    case "initialize":
      return NextResponse.json({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "era-ai", title: "Era AI", version: "0.1.0" },
          instructions: "Create motion-graphics videos with Era AI. Call list_looks to pick a style, estimate_credits to check cost, then create_video. Track with list_projects.",
        },
      });
    case "ping":
      return NextResponse.json({ jsonrpc: "2.0", id: msg.id, result: {} });
    case "tools/list":
      return NextResponse.json({ jsonrpc: "2.0", id: msg.id, result: { tools } });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      try {
        const result = await callTool(userId, name, args);
        if (!result) return rpcError(msg.id, -32602, `Unknown tool: ${name}`);
        return NextResponse.json({ jsonrpc: "2.0", id: msg.id, result });
      } catch (err) {
        console.error("[mcp] tool failed:", (err as Error).message);
        return NextResponse.json({ jsonrpc: "2.0", id: msg.id, result: text("Something went wrong. Please try again.", true) });
      }
    }
    default:
      return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function GET() {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  return new NextResponse("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}
