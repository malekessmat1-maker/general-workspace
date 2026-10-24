import { NextResponse } from "next/server";
import { looks } from "@/content/looks";
import { motionCategories, stylesIn } from "@/content/motionLibrary";
import { API_LOCKED_MESSAGE, apiEntitled, apiUser, corsHeaders, origin, preflight } from "@/lib/api-auth";
import { mcpEnabled } from "@/lib/api-keys";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, formatCredits } from "@/lib/claude/credits";
import { JOB_KINDS } from "@/lib/claude/models";
import { limit } from "@/lib/http";
import { apiAccount, apiApproveVideo, apiCreateVideo, apiGetVideo, apiListProjects, apiReviseVideo } from "@/lib/claude/public-api";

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
    description: "Show the connected Era AI account: credit balance and today's exports.",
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
    description: "List motion styles, optionally for one category (e.g. youtubers, ads, tech, finance). Optional input for create_video.",
    inputSchema: { type: "object", properties: { category: { type: "string", enum: motionCategories.map((c) => c.id) } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "estimate_credits",
    title: "Estimate credits",
    description: "Credits an edit will cost before you create it.",
    inputSchema: {
      type: "object",
      properties: { style: { type: "string", enum: [...JOB_KINDS], default: "other" } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "create_video",
    title: "Create an edit",
    description:
      "Ask VIVI, Era AI's editor, to plan an edit from a prompt: cuts, captions and motion. Spends credits (1, or 1.5 for hybrid and full_motion longer than 30 seconds). Returns the job; if status is 'queued' or 'running', poll get_video every ~10 seconds. When it has succeeded, the plan is in `plan`. Rendering the plan into a video file is coming soon (rendering: 'coming_soon').",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", minLength: 1, maxLength: 20000, description: "What the edit is: topic, tone, structure, script." },
        style: { type: "string", enum: [...JOB_KINDS], default: "other", description: "caption_only = captions on footage; hybrid = footage plus motion graphics; full_motion = fully animated; other = any other edit." },
        aspect_ratio: { type: "string", enum: ["9:16", "16:9", "1:1", "4:5"], default: "9:16" },
        transcript: { type: "string", maxLength: 200000, description: "Optional transcript with times, e.g. '0.00 Today I want to…'." },
        look_id: { type: "string", enum: looks.map((l) => l.id), description: "Optional, from list_looks." },
        motion_style_id: { type: "string", description: "Optional, from list_motion_styles." },
        colors: { type: "object", properties: { primary: hexColor, secondary: hexColor, accent: hexColor }, required: ["primary"], additionalProperties: false, description: "Optional brand colours." },
        duration_seconds: { type: "number", exclusiveMinimum: 0, maximum: 36000, description: "Length of the video in seconds. hybrid and full_motion longer than 30 seconds run on Opus (1.5 credits)." },
        focus: { type: "string", enum: ["captions", "cuts", "reframe"], description: "Optional: only captions, cuts or a reframe (fastest model)." },
        request_id: { type: "string", description: "Optional idempotency key (8–80 letters, digits, - or _): repeating it returns the same job instead of a second one." },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  {
    name: "approve_video",
    title: "Approve an edit's storyboard",
    description: "Approve a finished plan (its `plan.storyboard` shows six key moments) so it is rendered. Nothing renders before approval, and an approved plan renders once; to change it, request changes and approve the new plan. Only the latest plan of an edit can be approved.",
    inputSchema: { type: "object", properties: { video_id: { type: "string", description: "The id of the finished export or revision." } }, required: ["video_id"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_video",
    title: "Edit status",
    description: "Status of an edit or revision by id, with its plan once it has succeeded.",
    inputSchema: { type: "object", properties: { video_id: { type: "string" } }, required: ["video_id"], additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "request_changes",
    title: "Request changes",
    description: "Ask for changes to an edit's latest plan, in plain words. The first two changes per edit are free, then 0.3 credits each. Returns the revision job.",
    inputSchema: {
      type: "object",
      properties: { video_id: { type: "string" }, change: { type: "string", minLength: 1, maxLength: 20000 }, request_id: { type: "string" } },
      required: ["video_id", "change"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "list_projects",
    title: "Edits",
    description: "The account's recent edits, newest first.",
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
      const a = await apiAccount(userId);
      return a ? text(a) : text("Your credits can't be read right now.", true);
    }
    case "list_looks":
      return text({ looks: looks.map(({ id, name, vibe, bestFor }) => ({ id, name, vibe, best_for: bestFor })) });
    case "list_motion_styles": {
      const cats = args.category ? motionCategories.filter((c) => c.id === args.category) : motionCategories;
      return text({ categories: cats.map((c) => ({ id: c.id, name: c.name, styles: stylesIn(c.id).map((s) => ({ id: s.id, name: s.name, vibe: s.vibe })) })) });
    }
    case "estimate_credits": {
      const style = (JOB_KINDS as readonly string[]).includes(String(args.style)) ? String(args.style) : "other";
      const opus = style === "hybrid" || style === "full_motion";
      return text({ style, credits: formatCredits(opus ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export), revisions: `first ${FREE_REVISIONS_PER_EXPORT} free, then ${formatCredits(CREDIT_TENTHS.revision)} each` });
    }
    case "create_video": {
      const r = await apiCreateVideo(userId, args);
      return r.ok ? text(r.data) : text(r.message, true);
    }
    case "get_video": {
      const r = await apiGetVideo(userId, String(args.video_id ?? ""));
      return r.ok ? text(r.data) : text(r.message, true);
    }
    case "approve_video": {
      const r = await apiApproveVideo(userId, String(args.video_id ?? ""));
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
            "Era AI plans video edits with VIVI. Flow: optionally offer the user to pick a style, a look or colours (list_looks, list_motion_styles); then create_video; if it is queued or running, poll get_video every ~10s; share the plan and view_url. Use request_changes to change the latest plan. Rendering plans into video files is coming soon. Plans are AI-generated.",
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
