import { NextResponse } from "next/server";
import { looks } from "@/content/looks";
import { templateCategories, templatesIn } from "@/content/templates";
import { API_LOCKED_MESSAGE, apiEntitled, apiUser, corsHeaders, origin, preflight } from "@/lib/api-auth";
import { mcpEnabled } from "@/lib/api-keys";
import { durationsFor, GENERATE_DURATIONS, GRAPHIC_DURATIONS, outputCredits } from "@/lib/credits";
import { limit } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { apiCreateVideo, apiGetVideo, apiListProjects, apiReviseVideo } from "@/lib/video/public-api";

/**
 * Era AI MCP server — stateless Streamable HTTP (JSON-RPC 2.0 over POST).
 * Works with Claude, ChatGPT, Cursor, VS Code, Windsurf and any MCP client.
 * Auth: OAuth 2.1 ("Sign in with Era", discovered via WWW-Authenticate) or an
 * API key sent as `Authorization: Bearer era_sk_…`.
 * Spec: https://modelcontextprotocol.io/specification/2025-06-18
 */

const SUPPORTED = ["2025-06-18", "2025-03-26", "2024-11-05"];

type RpcRequest = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const hexColor = { type: "string", pattern: "^#[0-9a-fA-F]{6}$" };
const tools = [
  {
    name: "get_account",
    title: "Account",
    description: "Show the connected Era AI account: credit balance and Priority status.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_looks",
    title: "Looks",
    description: "List Era's visual looks (ids, names, what they suit). Optional input for create_video.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_motion_styles",
    title: "Motion styles",
    description: "List templates from Era's template library, optionally for one category (e.g. creators, ads, tech, finance). Optional input for create_video as motion_style_id.",
    inputSchema: { type: "object", properties: { category: { type: "string", enum: templateCategories.map((c) => c.id) } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "estimate_credits",
    title: "Estimate credits",
    description: "Credits a video will cost before you create it.",
    inputSchema: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["motion", "graphic"], default: "motion" },
        duration_seconds: { type: "integer", enum: [...new Set([...GENERATE_DURATIONS, ...GRAPHIC_DURATIONS])] },
      },
      required: ["duration_seconds"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "create_video",
    title: "Create a video",
    description:
      "Create a video from a prompt with Era AI. Spends credits. Customising is optional: before calling, you may offer the user to choose colours, a look or a motion style — if they decline, send the prompt alone. Returns a video id; poll get_video every ~30 seconds (most videos take 3–8 minutes) until status is 'ready', then share download_url or view_url.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", minLength: 3, maxLength: 4000, description: "What the video is about: topic, tone, structure, script." },
        type: { type: "string", enum: ["motion", "graphic"], default: "motion", description: "motion = full video; graphic = one short animated element." },
        aspect_ratio: { type: "string", enum: ["9:16", "16:9", "1:1", "4:5"], default: "9:16" },
        duration_seconds: { type: "integer", description: `motion: ${GENERATE_DURATIONS.join("/")}; graphic: ${GRAPHIC_DURATIONS.join("/")}` },
        look_id: { type: "string", enum: looks.map((l) => l.id), description: "Optional, from list_looks." },
        motion_style_id: { type: "string", description: "Optional, from list_motion_styles." },
        colors: { type: "object", properties: { primary: hexColor, secondary: hexColor, accent: hexColor }, required: ["primary"], additionalProperties: false, description: "Optional brand colours." },
        visuals: { type: "string", enum: ["graphics", "mixed"], description: "Optional: graphics only, or mix in AI footage where it fits (motion only)." },
        voiceover: { type: "boolean", description: "Optional (motion only). Omit to let Era decide." },
        music: { type: "boolean", description: "Optional (motion only). Omit to let Era decide." },
        request_id: { type: "string", description: "Optional idempotency key (8–80 chars): repeating it returns the same video instead of a second one." },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  {
    name: "get_video",
    title: "Video status",
    description: "Status of a video by id. When status is 'ready' it includes download_url (valid for one hour) and view_url.",
    inputSchema: { type: "object", properties: { video_id: { type: "string" } }, required: ["video_id"], additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "request_changes",
    title: "Request changes",
    description: "Ask for changes to a ready video, in plain words. Makes a new version (spends credits) and keeps the earlier one. Returns the new video id to poll with get_video.",
    inputSchema: {
      type: "object",
      properties: { video_id: { type: "string" }, change: { type: "string", minLength: 3, maxLength: 2000 }, request_id: { type: "string" } },
      required: ["video_id", "change"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "list_projects",
    title: "Projects",
    description: "The account's recent projects with status and the latest video id.",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50, default: 10 } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
];

const text = (value: unknown, isError = false) => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
  ...(typeof value === "object" && value !== null && !isError ? { structuredContent: value } : {}),
  ...(isError ? { isError: true } : {}),
});

async function callTool(userId: string, name: string, args: Record<string, unknown>) {
  switch (name) {
    case "get_account": {
      const s = await serverRpc<{ email: string; unlimited: boolean; priority: boolean; balance: number }>("server_user_summary", { p_user_id: userId });
      return text({ email: s.email, credits: s.unlimited ? "unlimited" : s.balance, priority: s.priority });
    }
    case "list_looks":
      return text({ looks: looks.map(({ id, name, vibe, bestFor }) => ({ id, name, vibe, best_for: bestFor })) });
    case "list_motion_styles": {
      const cats = args.category ? templateCategories.filter((c) => c.id === args.category) : templateCategories;
      return text({ categories: cats.map((c) => ({ id: c.id, name: c.name, styles: templatesIn(c.id).map((s) => ({ id: s.id, name: s.name, vibe: s.description })) })) });
    }
    case "estimate_credits": {
      const type = args.type === "graphic" ? "graphic" : "motion";
      const seconds = Number(args.duration_seconds);
      if (!durationsFor(type).includes(seconds)) return text(`duration_seconds must be one of ${durationsFor(type).join(", ")} for ${type}`, true);
      return text({ type, duration_seconds: seconds, credits: outputCredits(type, seconds) });
    }
    case "create_video": {
      const r = await apiCreateVideo(userId, args);
      return r.ok ? text(r.data) : text(r.message, true);
    }
    case "get_video": {
      const r = await apiGetVideo(userId, String(args.video_id ?? ""));
      return r.ok ? text(r.data) : text(r.message, true);
    }
    case "request_changes": {
      const r = await apiReviseVideo(userId, String(args.video_id ?? ""), { prompt: args.change, request_id: args.request_id });
      return r.ok ? text(r.data) : text(r.message, true);
    }
    case "list_projects":
      return text({ projects: await apiListProjects(userId, Math.min(50, Math.max(1, Number(args.limit ?? 10)))) });
    default:
      return null;
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { ...corsHeaders, ...headers } });
const rpcError = (id: RpcRequest["id"], code: number, message: string, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

export async function POST(req: Request) {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  const limited = limit(req, "mcp", 60);
  if (limited) return limited;

  const userId = await apiUser(req);
  if (!userId) {
    return json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized: connect with your Era AI account, or send an API key from Settings → API & integrations." } },
      401,
      { "WWW-Authenticate": `Bearer resource_metadata="${origin()}/.well-known/oauth-protected-resource"` },
    );
  }

  if (!(await apiEntitled(userId))) {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32002, message: API_LOCKED_MESSAGE() } }, 402);
  }

  let msg: RpcRequest;
  try {
    msg = (await req.json()) as RpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }
  if (Array.isArray(msg)) return rpcError(null, -32600, "Batching is not supported", 400);

  // Notifications and responses (no id) are acknowledged with 202.
  if (msg.id === undefined || msg.id === null) return new NextResponse(null, { status: 202, headers: corsHeaders });

  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return json({
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "era-ai", title: "Era AI", version: "1.0.0" },
          instructions:
            "Era AI makes videos from a prompt. Flow: optionally offer the user to pick colours / a look / a motion style (list_looks, list_motion_styles) — it's optional; then create_video; poll get_video every ~30s until status is 'ready'; share download_url (valid 1 hour) or view_url. Use request_changes for edits. Videos are AI-generated; tell the user to label them as such where required.",
        },
      });
    }
    case "ping":
      return json({ jsonrpc: "2.0", id: msg.id, result: {} });
    case "tools/list":
      return json({ jsonrpc: "2.0", id: msg.id, result: { tools } });
    case "resources/list":
      return json({ jsonrpc: "2.0", id: msg.id, result: { resources: [] } });
    case "prompts/list":
      return json({ jsonrpc: "2.0", id: msg.id, result: { prompts: [] } });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      try {
        const result = await callTool(userId, name, args);
        if (!result) return rpcError(msg.id, -32602, `Unknown tool: ${name}`);
        return json({ jsonrpc: "2.0", id: msg.id, result });
      } catch (err) {
        console.error("[mcp] tool failed:", (err as Error).message);
        return json({ jsonrpc: "2.0", id: msg.id, result: text("Something went wrong. Please try again.", true) });
      }
    }
    default:
      return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function GET() {
  if (!mcpEnabled()) return new NextResponse("Not found", { status: 404 });
  // No server-initiated stream: this server answers each POST directly.
  return new NextResponse("Method Not Allowed", { status: 405, headers: { ...corsHeaders, Allow: "POST" } });
}

export const OPTIONS = preflight;
