import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { looks, resolveLookId } from "@/content/looks";
import { motionStyleIds } from "@/content/motionLibrary";
import { serverRpc } from "@/lib/supabase/server";
import { apiVideo } from "./api-shape";
import { getVideoService } from "./config";
import { reviseVideo, startVideo, type StartInput } from "./start";
import { supabaseJobStore } from "./supabase-store";

/**
 * The operations behind both the REST API (/api/v1) and the MCP tools, in the
 * public snake_case shape. Every call is for one authenticated user.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours must be 6-digit hex, e.g. #FF5A1F");
const lookIds = looks.map((l) => l.id) as [string, ...string[]];

export const createVideoInput = z.object({
  prompt: z.string().trim().min(3).max(4000),
  type: z.enum(["motion", "graphic"]).default("motion"),
  aspect_ratio: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  duration_seconds: z.number().int().optional(),
  look_id: z.preprocess(resolveLookId, z.enum(lookIds).optional()),
  motion_style_id: z.enum(motionStyleIds).optional(),
  colors: z.object({ primary: hex, secondary: hex.optional(), accent: hex.optional() }).optional(),
  visuals: z.enum(["graphics", "mixed"]).optional(),
  voiceover: z.boolean().optional(),
  music: z.boolean().optional(),
  request_id: z.string().regex(/^[\w-]{8,80}$/).optional(),
});

export type ApiResult<T> = { ok: true; data: T; status?: number } | { ok: false; status: number; code: string; message: string };

async function emailOf(userId: string) {
  return (await serverRpc<{ email: string }>("server_user_summary", { p_user_id: userId }).catch(() => null))?.email ?? null;
}

export async function apiCreateVideo(userId: string, raw: unknown, idempotencyKey?: string | null): Promise<ApiResult<ReturnType<typeof apiVideo>>> {
  const parsed = createVideoInput.safeParse(raw);
  if (!parsed.success) return { ok: false, status: 400, code: "invalid_request", message: parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ") };
  const d = parsed.data;
  const requestId = d.request_id ?? (idempotencyKey && /^[\w-]{8,80}$/.test(idempotencyKey) ? idempotencyKey : `api-${randomUUID()}`);
  const input: StartInput = {
    clientRequestId: requestId,
    output: d.type,
    prompt: d.prompt,
    aspect: d.aspect_ratio,
    durationSeconds: d.duration_seconds,
    lookId: d.look_id ?? null,
    visuals: d.visuals,
    narration: d.voiceover,
    music: d.music,
    style: d.colors || d.motion_style_id ? { colors: d.colors, motionStyleId: d.motion_style_id } : undefined,
    references: [],
  };
  const out = await startVideo({ id: userId, email: await emailOf(userId) }, input);
  if (!out.ok) return { ok: false, status: out.status, code: out.code, message: out.message };
  return { ok: true, data: apiVideo(out.job), status: out.duplicate ? 200 : 201 };
}

export async function apiGetVideo(userId: string, id: string): Promise<ApiResult<ReturnType<typeof apiVideo>>> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, status: 404, code: "not_found", message: "Video not found." };
  let job = await supabaseJobStore.get(id);
  if (!job || job.userId !== userId) return { ok: false, status: 404, code: "not_found", message: "Video not found." };
  const live = await serverRpc<boolean>("server_project_live", { p_user_id: userId, p_ref: job.projectRef }).catch(() => false);
  if (!live) return { ok: false, status: 404, code: "not_found", message: "Video not found." };
  const service = getVideoService();
  if (service) job = await service.touch(job).catch(() => job!);
  return { ok: true, data: apiVideo(job) };
}

export async function apiReviseVideo(userId: string, id: string, raw: unknown, idempotencyKey?: string | null): Promise<ApiResult<ReturnType<typeof apiVideo>>> {
  const parsed = z.object({ prompt: z.string().trim().min(3).max(2000), request_id: z.string().regex(/^[\w-]{8,80}$/).optional() }).safeParse(raw);
  if (!parsed.success) return { ok: false, status: 400, code: "invalid_request", message: "prompt: describe the change in 3–2000 characters." };
  const current = await apiGetVideo(userId, id);
  if (!current.ok) return current;
  const requestId = parsed.data.request_id ?? (idempotencyKey && /^[\w-]{8,80}$/.test(idempotencyKey) ? idempotencyKey : `api-${randomUUID()}`);
  const out = await reviseVideo(userId, id, { clientRequestId: requestId, prompt: parsed.data.prompt, references: [] }, parsed.data.prompt.slice(0, 140));
  if (!out.ok) return { ok: false, status: out.status, code: out.code, message: out.message };
  return { ok: true, data: apiVideo(out.job), status: out.duplicate ? 200 : 201 };
}

export async function apiListProjects(userId: string, max = 20) {
  return serverRpc<unknown[]>("server_list_projects_live", { p_user_id: userId, p_limit: Math.min(100, Math.max(1, max)) });
}
