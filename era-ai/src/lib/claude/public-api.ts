import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getLook, looks, resolveLookId } from "@/content/looks";
import { getMotionStyle, motionStyleIds } from "@/content/motionLibrary";
import { siteUrl } from "@/lib/site";
import { formatCredits } from "./credits";
import { JOB_FOCUSES, JOB_KINDS } from "./models";
import { refusalResponse } from "./public";
import { claudeRpc, getClaudeService } from "./server";
import type { JobRow } from "./service";
import { createSupabaseClaudeStore, notInstalled } from "./supabase-store";

/**
 * The operations behind both the REST API (/api/v1) and the MCP tools, in the public snake_case
 * shape. Every call is for one authenticated user and runs as a Claude job: an export plans a new
 * edit, a revision changes the latest plan. Rendering the plan into a video is coming soon.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours must be 6-digit hex, e.g. #FF5A1F");
const lookIds = looks.map((l) => l.id) as [string, ...string[]];
const requestId = z.string().regex(/^[A-Za-z0-9_-]{8,80}$/);

export const createVideoInput = z.object({
  prompt: z.string().trim().min(1).max(20_000),
  style: z.enum(JOB_KINDS).default("other"),
  aspect_ratio: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  transcript: z.string().max(200_000).optional(),
  look_id: z.preprocess(resolveLookId, z.enum(lookIds).optional()),
  motion_style_id: z.enum(motionStyleIds).optional(),
  colors: z.object({ primary: hex, secondary: hex.optional(), accent: hex.optional() }).optional(),
  /** Length of the video in seconds: full_motion and hybrid longer than 30 s run on Opus. */
  duration_seconds: z.number().positive().max(36_000).optional(),
  /** captions | cuts | reframe: a narrower job, run on the fastest model. */
  focus: z.enum(JOB_FOCUSES).optional(),
  request_id: requestId.optional(),
});

export type ApiResult<T> = { ok: true; data: T; status?: number } | { ok: false; status: number; code: string; message: string };
type ApiJob = ReturnType<typeof apiJob>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OFF = { ok: false as const, status: 503, code: "unavailable", message: "Editing with VIVI isn't switched on yet." };
const NOT_FOUND = { ok: false as const, status: 404, code: "not_found", message: "Video not found." };

/** A job in the public API shape: no costs, no internals. */
export function apiJob(job: JobRow) {
  let plan: unknown = null;
  try {
    plan = job.output ? JSON.parse(job.output) : null;
  } catch {
    plan = null;
  }
  const exportId = job.parent_job_id ?? job.id;
  return {
    id: job.id,
    type: job.job_type,
    style: job.kind,
    parent_id: job.parent_job_id,
    status: job.status,
    credits: formatCredits(job.credits_tenths),
    refunded: job.refunded,
    plan,
    text: plan === null ? job.output : null,
    error: job.error,
    /** "awaiting": check plan.storyboard, then approve; nothing renders before. "approved": renders once. */
    approval: job.approval_status ?? null,
    render: job.render_status ?? null,
    rendering: "coming_soon" as const,
    view_url: `${siteUrl()}/chat/${exportId}`,
    created_at: job.created_at,
    finished_at: job.finished_at,
  };
}

const keyFrom = (explicit: string | undefined, header: string | null | undefined) =>
  explicit ?? (header && requestId.safeParse(header).success ? header : `api-${randomUUID()}`);

async function guard<T>(run: () => Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  try {
    return await run();
  } catch (err) {
    if (notInstalled(err)) return OFF;
    throw err;
  }
}

export async function apiCreateVideo(userId: string, raw: unknown, idempotencyKey?: string | null): Promise<ApiResult<ApiJob>> {
  const parsed = createVideoInput.safeParse(raw);
  if (!parsed.success) return { ok: false, status: 400, code: "invalid_request", message: parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ") };
  const service = getClaudeService();
  if (!service) return OFF;
  const d = parsed.data;
  const extras = [
    d.look_id ? `Look: ${getLook(d.look_id)?.name ?? d.look_id}` : null,
    d.motion_style_id ? `Motion style: ${getMotionStyle(d.motion_style_id)?.name ?? d.motion_style_id}` : null,
    d.colors ? `Colours: ${[d.colors.primary, d.colors.secondary, d.colors.accent].filter(Boolean).join(", ")}` : null,
  ].filter(Boolean);
  const prompt = [d.prompt, extras.length ? extras.join("\n") : null, `Format: ${d.aspect_ratio}`].filter(Boolean).join("\n\n");
  return guard(async () => {
    const r = await service.submit({
      userId, kind: d.style, type: "export", prompt, transcript: d.transcript, durationSeconds: d.duration_seconds ?? null, focus: d.focus ?? null,
      clientRequestId: keyFrom(d.request_id, idempotencyKey),
    });
    if (!r.ok) {
      const { status, message } = refusalResponse(r);
      return { ok: false, status, code: r.code, message };
    }
    return { ok: true, data: apiJob(r.job), status: r.duplicate ? 200 : r.job.status === "queued" ? 202 : 201 };
  });
}

export async function apiGetVideo(userId: string, id: string): Promise<ApiResult<ApiJob>> {
  if (!UUID.test(id)) return NOT_FOUND;
  return guard(async () => {
    const job = await createSupabaseClaudeStore(claudeRpc).getJob(id, userId);
    return job ? { ok: true, data: apiJob(job) } : NOT_FOUND;
  });
}

/** Changes the latest plan of an export. `id` may be the export or any of its revisions. */
export async function apiReviseVideo(userId: string, id: string, raw: unknown, idempotencyKey?: string | null): Promise<ApiResult<ApiJob>> {
  const parsed = z.object({ prompt: z.string().trim().min(1).max(20_000), request_id: requestId.optional() }).safeParse(raw);
  if (!parsed.success) return { ok: false, status: 400, code: "invalid_request", message: "prompt: describe the change in up to 20,000 characters." };
  if (!UUID.test(id)) return NOT_FOUND;
  const service = getClaudeService();
  if (!service) return OFF;
  return guard(async () => {
    const job = await createSupabaseClaudeStore(claudeRpc).getJob(id, userId);
    if (!job || job.job_type === "analysis") return NOT_FOUND;
    const r = await service.submit({
      userId, kind: job.kind, type: "revision", parentJobId: job.parent_job_id ?? job.id, prompt: parsed.data.prompt,
      clientRequestId: keyFrom(parsed.data.request_id, idempotencyKey),
    });
    if (!r.ok) {
      const { status, message } = refusalResponse(r);
      return { ok: false, status, code: r.code, message };
    }
    return { ok: true, data: apiJob(r.job), status: r.duplicate ? 200 : r.job.status === "queued" ? 202 : 201 };
  });
}

/** Approves a finished plan's storyboard for rendering (once; only the latest plan of an edit). */
export async function apiApproveVideo(userId: string, id: string): Promise<ApiResult<ApiJob>> {
  if (!UUID.test(id)) return NOT_FOUND;
  return guard(async () => {
    const r = await claudeRpc<{ ok: boolean; code?: string; job?: JobRow }>("server_claude_approve", { p_job_id: id, p_user_id: userId });
    if (r.ok && r.job) return { ok: true, data: apiJob(r.job) };
    if (r.code === "not_found") return NOT_FOUND;
    return { ok: false, status: 409, code: r.code ?? "conflict", message: r.code === "superseded" ? "A newer plan replaced this one; approve the latest revision." : "This plan isn't finished yet." };
  });
}

/** The account's edits (exports), newest first. */
export async function apiListProjects(userId: string, max = 20) {
  const rows = await claudeRpc<{ id: string; title: string; created_at: string }[]>("server_claude_chats", { p_user_id: userId, p_limit: Math.min(100, Math.max(1, max)) }).catch(() => []);
  return (rows ?? []).map((r) => ({ id: r.id, title: r.title, created_at: r.created_at, view_url: `${siteUrl()}/chat/${r.id}` }));
}

/** Credit balance and today's exports, for get_account. */
export async function apiAccount(userId: string) {
  const w = await claudeRpc<{ balance_tenths: number; exports_today: number; export_limit: number }>("server_claude_wallet", { p_user_id: userId }).catch(() => null);
  return w ? { credits: formatCredits(w.balance_tenths), exports_today: w.exports_today, export_limit: w.export_limit } : null;
}
