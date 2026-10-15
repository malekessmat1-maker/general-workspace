import "server-only";
import { randomBytes } from "node:crypto";
import { getOutput } from "@/lib/credits";
import { notifyOps } from "@/lib/notify";
import { serverRpc } from "@/lib/supabase/server";
import { brandFor, type StartInput } from "@/lib/video/start";
import { checkReferences } from "@/lib/video/requests";
import type { PublicJob } from "@/lib/video/status";
import type { ReferenceImage } from "@/lib/video/types";
import { publicOperation } from "./chat-public";
import type { BillableVideoRequest } from "./motionvid-billable";
import type { Operation, StartOutcome } from "./orchestrator";
import { chatEngine, getBillingSummary, getOrchestrator } from "./server";

/**
 * The chat on the billing engine (when it is live): new videos and edits are
 * funded from the customer's plan credits, with the cost set aside first. When
 * the customer can't cover the next video, the chat stops and says they're out
 * of credits — the server is the authority; the browser only reflects it.
 */

type Op = Parameters<typeof publicOperation>[0];

export type ChatResult =
  | { ok: true; ref: string; job: PublicJob }
  | { ok: false; status: number; code: string; message: string; need?: number; have?: number; job?: PublicJob };

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "ERA-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

const outOfCredits = (need: number, have: number, job?: PublicJob): ChatResult => ({
  ok: false,
  status: 402,
  code: "out_of_credits",
  message: `You're out of credits. This video needs ${need} credit${need === 1 ? "" : "s"} set aside and you have ${Math.max(have, 0)}.`,
  need,
  have: Math.max(have, 0),
  ...(job ? { job } : {}),
});

/** Credits the chat can spend right now (for the out-of-credits lock). */
export async function chatCredits(userId: string): Promise<{ available: number; minimum: { motion: number; graphic: number } } | null> {
  const engine = await chatEngine();
  if (!engine) return null;
  const summary = await getBillingSummary(userId);
  return { available: summary?.generation.available ?? 0, minimum: engine.minimum };
}

async function mapStart(userId: string, out: StartOutcome): Promise<ChatResult> {
  if (!out.ok) {
    switch (out.code) {
      case "insufficient_allowance":
        return outOfCredits(out.generation.required, out.generation.available);
      case "daily_limit":
        return { ok: false, status: 503, code: "daily_limit", message: "New videos are paused for today. Nothing was charged — please try again tomorrow." };
      case "submissions_blocked":
        return { ok: false, status: 503, code: "paused", message: "New videos are paused right now. Nothing was charged." };
      case "account_frozen":
      case "shortfall_open":
        return { ok: false, status: 403, code: "account_paused", message: "Paid work is paused on your account. Nothing was charged — email us and we'll sort it out." };
      case "active_job":
        return { ok: false, status: 409, code: "active_job", message: "Another video is still being made. Wait for it to finish, then try again." };
      case "project_not_found":
      case "parent_not_found":
        return { ok: false, status: 404, code: out.code, message: "We couldn't find that video." };
      default:
        return { ok: false, status: 503, code: "provider_off", message: "Instant generation isn't switched on yet." };
    }
  }
  const op = out.operation as Op;
  const all = op.project_ref ? await projectOperations(userId, op.project_ref) : [op];
  const version = Math.max(1, all.findIndex((o) => o.id === op.id) + 1);
  const job = publicOperation(op, version);
  // Sent, but the estimate plus the margin was more than the customer has: it was cancelled at once.
  if (op.stop_code === "out_of_credits") {
    const est = op.provider_estimate as { generation?: number; margin_percent?: number } | null;
    const need = est?.generation !== undefined ? Math.ceil((est.generation * (100 + (est.margin_percent ?? 0))) / 100) : (op.reservations.find((r) => r.unit === "generation")?.amount ?? 0);
    const have = (await getBillingSummary(userId))?.generation.available ?? 0;
    return outOfCredits(need, have, job);
  }
  return { ok: true, ref: op.project_ref ?? "", job };
}

export async function startChatVideo(user: { id: string; email?: string | null }, d: StartInput): Promise<ChatResult> {
  const engine = await chatEngine();
  if (!engine) return { ok: false, status: 503, code: "provider_off", message: "Instant generation isn't switched on yet." };
  const refs = await checkReferences(user.id, d.references);
  if (!refs.ok) return { ok: false, status: refs.status, code: "invalid_reference", message: refs.message };
  const duration = d.durationSeconds ?? 15;
  const brand = brandFor(d);
  const request: BillableVideoRequest = {
    prompt: d.prompt,
    options: {
      output: d.output,
      aspect: d.aspect,
      durationSeconds: duration,
      ...(d.output === "motion" ? { visuals: d.visuals, narration: d.narration, music: d.music } : {}),
      ...(brand ? { brand } : {}),
    },
    references: refs.refs,
  };
  const title = `${getOutput(d.output).prefix} · ${d.prompt.replace(/\s+/g, " ").slice(0, 70)}`.slice(0, 140);
  const out = await getOrchestrator().start({
    userId: user.id,
    clientRequestId: d.clientRequestId,
    projectRef: projectRef(),
    parentOperationId: null,
    kind: "generate",
    provider: engine.provider,
    request: request as unknown as Record<string, unknown>,
    newProject: { title, prompt: d.prompt, aspect: d.aspect, duration_seconds: duration },
  });
  if (out.ok && !out.duplicate) await notifyOps(`New video (plan credits) ${out.operation.project_ref}`, `${user.email ?? user.id}\n${title}`, out.operation.project_ref ?? out.operation.id).catch(() => undefined);
  return mapStart(user.id, out);
}

export async function editChatVideo(user: { id: string }, parentId: string, d: { clientRequestId: string; prompt: string; references: ReferenceImage[] }): Promise<ChatResult> {
  const engine = await chatEngine();
  if (!engine) return { ok: false, status: 503, code: "provider_off", message: "Edits aren't switched on yet." };
  const parent = await serverRpc<Op | null>("server_billing_operation", { p_operation_id: parentId }).catch(() => null);
  if (!parent || parent.user_id !== user.id || !parent.project_ref) return { ok: false, status: 404, code: "parent_not_found", message: "We couldn't find that video." };
  if (parent.state !== "settled" || parent.terminal_status !== "completed" || !parent.result || !parent.provider_job_id) {
    return { ok: false, status: 409, code: "not_ready", message: "Changes can be made once this version is finished." };
  }
  const prev = (parent.request ?? {}) as unknown as BillableVideoRequest;
  if (prev.options?.output !== "motion") return { ok: false, status: 409, code: "not_revisable", message: "Single graphics can't be edited. Start a new chat instead." };
  const request: BillableVideoRequest = {
    prompt: d.prompt,
    options: prev.options,
    references: d.references,
    parentProviderJobId: parent.provider_job_id,
    parentUsedGeneration: parent.reservations.find((r) => r.unit === "generation")?.consumed ?? undefined,
  };
  const out = await getOrchestrator().start({
    userId: user.id,
    clientRequestId: d.clientRequestId,
    projectRef: parent.project_ref,
    parentOperationId: parent.id,
    kind: "revise",
    provider: parent.provider,
    request: request as unknown as Record<string, unknown>,
  });
  return mapStart(user.id, out);
}

export async function projectOperations(userId: string, ref: string): Promise<Op[]> {
  return (await serverRpc<Op[]>("server_billing_project_operations", { p_user_id: userId, p_project_ref: ref }).catch(() => [])) ?? [];
}

const lastRefresh = new Map<string, number>();
const ACTIVE = ["submitting", "running", "stopping", "completed", "failed", "canceled", "reconciling"];

/** One of the customer's chat videos, refreshed from the provider at most every 10 seconds while it is in progress. */
export async function chatOperation(userId: string, id: string): Promise<PublicJob | null> {
  let op = await serverRpc<Op | null>("server_billing_operation", { p_operation_id: id }).catch(() => null);
  if (!op || op.user_id !== userId) return null;
  const now = Date.now();
  if (ACTIVE.includes(op.state) && now - (lastRefresh.get(id) ?? 0) > 10_000) {
    lastRefresh.set(id, now);
    if (lastRefresh.size > 5000) lastRefresh.clear();
    const refreshed = (await getOrchestrator().refresh(id).catch(() => null)) as Op | null;
    if (refreshed) op = refreshed;
  }
  const all = op.project_ref ? await projectOperations(userId, op.project_ref) : [op];
  return publicOperation(op as Op, Math.max(1, all.findIndex((o) => o.id === op!.id) + 1));
}

export type { Operation };
