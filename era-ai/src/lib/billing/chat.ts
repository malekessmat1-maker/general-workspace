import "server-only";
import { randomBytes } from "node:crypto";
import type { ChatCredits } from "@/components/chat/ChatApp";
import { durationsFor, getOutput } from "@/lib/credits";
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
  | { ok: false; status: number; code: string; message: string; unit?: "generation" | "export"; need?: number; have?: number; job?: PublicJob };

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "ERA-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

const exportsText = (n: number) => `${Math.max(n, 0)} export${n === 1 ? "" : "s"}`;

const outOfCredits = (unit: "generation" | "export", need: number, have: number, job?: PublicJob): ChatResult => ({
  ok: false,
  status: 402,
  code: "out_of_credits",
  message:
    unit === "export"
      ? `You're out of exports. This video needs ${exportsText(need)} and you have ${exportsText(have)} left.`
      : `You're out of credits. This video needs ${need} credit${need === 1 ? "" : "s"} set aside and you have ${Math.max(have, 0)}.`,
  unit,
  need,
  have: Math.max(have, 0),
  ...(job ? { job } : {}),
});

const DAILY_LIMIT_MESSAGE = "New videos are paused for today. Nothing was charged — please try again tomorrow.";

export type BillingWallet = { available: number; exportAvailable: number; minimum: { motion: number; graphic: number; export: number } };

/**
 * What the chat can spend right now (for the out-of-credits lock): null when the chat isn't on
 * the billing engine, "unavailable" when it is but the balance can't be read (never shown as 0).
 */
export async function chatCredits(userId: string): Promise<BillingWallet | "unavailable" | null> {
  const engine = await chatEngine();
  if (!engine) return null;
  const summary = await getBillingSummary(userId);
  if (!summary) return "unavailable";
  return { available: summary.generation.available, exportAvailable: summary.export.available, minimum: engine.minimum };
}

/**
 * The chat's wallet for the browser. An unreadable balance is "unknown", so it never locks the
 * chat by mistake; an unlimited (or admin) account is never locked either.
 */
export function billingWallet(b: BillingWallet | "unavailable", unlimited = false): ChatCredits {
  return b === "unavailable"
    ? { engine: "billing", available: null, exportAvailable: null, unlimited, minimum: null }
    : { engine: "billing", available: b.available, exportAvailable: b.exportAvailable, unlimited, minimum: b.minimum };
}

/** Accounts marked unlimited (and admins) make videos without plan credits; Era covers the cost. */
export const isUnlimitedAccount = (a: { unlimited?: boolean; isAdmin?: boolean } | null | undefined) => Boolean(a?.unlimited || a?.isAdmin);

/** What an unlimited account always has available on the ledger (topped up before each video). */
const UNLIMITED_FLOAT = { generation: 2000, export: 200 };

/**
 * An unlimited account still goes through the ledger (so every video is set aside, followed,
 * cross-checked and counted against the daily limit); its allowance is simply topped up first,
 * recorded as an operator adjustment by "system:unlimited-account".
 */
async function topUpUnlimited(userId: string): Promise<void> {
  const summary = await getBillingSummary(userId);
  if (!summary) return;
  for (const unit of ["generation", "export"] as const) {
    const short = UNLIMITED_FLOAT[unit] - summary[unit].available;
    if (short > 0) {
      await serverRpc("server_billing_admin_adjust", {
        p_user_id: userId,
        p_unit: unit,
        p_amount: short,
        p_actor: "system:unlimited-account",
        p_reason: "Unlimited account: allowance topped up so the video can run (Era covers the cost)",
      }).catch((err) => console.error("[chat] unlimited top-up failed:", (err as Error).message));
    }
  }
}

export const studioWallet = (account: { balance: number; unlimited: boolean }): ChatCredits => ({
  engine: "studio",
  available: account.balance,
  exportAvailable: null,
  unlimited: account.unlimited,
  minimum: null,
});

async function mapStart(userId: string, out: StartOutcome): Promise<ChatResult> {
  if (!out.ok) {
    switch (out.code) {
      case "insufficient_allowance": {
        const unit = out.generation.available < out.generation.required ? "generation" : "export";
        return outOfCredits(unit, out[unit].required, out[unit].available);
      }
      case "daily_limit":
        return { ok: false, status: 503, code: "daily_limit", message: DAILY_LIMIT_MESSAGE };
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
    const tu = out.trueUp;
    if (tu?.code === "out_of_credits" && tu.unit && tu[tu.unit]) return outOfCredits(tu.unit, tu[tu.unit]!.required, tu[tu.unit]!.available, job);
    // A repeated request for the same video: the figures come from what was recorded.
    const est = (op.provider_estimate ?? {}) as { required_generation?: number; required_export?: number };
    const summary = await getBillingSummary(userId);
    const held = (unit: string) => op.reservations.find((r) => r.unit === unit && r.status === "held")?.amount ?? 0;
    const gen = { required: Number(est.required_generation ?? 0), available: (summary?.generation.available ?? 0) + held("generation") };
    const exp = { required: Number(est.required_export ?? 0), available: (summary?.export.available ?? 0) + held("export") };
    return exp.required > exp.available && gen.required <= gen.available ? outOfCredits("export", exp.required, exp.available, job) : outOfCredits("generation", gen.required, gen.available, job);
  }
  if (op.stop_code === "daily_limit") return { ok: false, status: 503, code: "daily_limit", message: DAILY_LIMIT_MESSAGE, job };
  return { ok: true, ref: op.project_ref ?? "", job };
}

export async function startChatVideo(user: { id: string; email?: string | null; unlimited?: boolean }, d: StartInput): Promise<ChatResult> {
  const engine = await chatEngine();
  if (!engine) return { ok: false, status: 503, code: "provider_off", message: "Instant generation isn't switched on yet." };
  if (user.unlimited) await topUpUnlimited(user.id);
  const refs = await checkReferences(user.id, d.references);
  if (!refs.ok) return { ok: false, status: refs.status, code: "invalid_reference", message: refs.message };
  const allowed = durationsFor(d.output);
  const duration = d.durationSeconds ?? allowed[0];
  if (!allowed.includes(duration)) return { ok: false, status: 400, code: "invalid_duration", message: `Choose a length of ${allowed.join(", ")} seconds.` };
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

export async function editChatVideo(user: { id: string; unlimited?: boolean }, parentId: string, d: { clientRequestId: string; prompt: string; references: ReferenceImage[] }): Promise<ChatResult> {
  const engine = await chatEngine();
  if (!engine) return { ok: false, status: 503, code: "provider_off", message: "Edits aren't switched on yet." };
  if (user.unlimited) await topUpUnlimited(user.id);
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
    // What the video being edited really cost, including anything above its set-aside.
    parentUsedGeneration: (parent.reservations.find((r) => r.unit === "generation")?.consumed ?? 0) + Number(parent.overrun_generation ?? 0),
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
const ACTIVE = ["reserved", "submitting", "running", "stopping", "completed", "failed", "canceled", "reconciling"];
/** A video the studio was too busy to take is retried this many times, then not started (nothing charged). */
const MAX_SEND_ATTEMPTS = 5;

/** One of the customer's chat videos, refreshed from the provider at most every 10 seconds while it is in progress. */
export async function chatOperation(userId: string, id: string): Promise<PublicJob | null> {
  let op = await serverRpc<Op | null>("server_billing_operation", { p_operation_id: id }).catch(() => null);
  if (!op || op.user_id !== userId) return null;
  const now = Date.now();
  if (ACTIVE.includes(op.state) && now - (lastRefresh.get(id) ?? 0) > 10_000) {
    lastRefresh.set(id, now);
    if (lastRefresh.size > 5000) lastRefresh.clear();
    const orchestrator = getOrchestrator();
    let next: Op | null = null;
    if (op.state === "reserved") {
      // The studio was busy: send it again once its retry time has come (not only at the daily sweep).
      if ((op.attempts ?? 0) >= MAX_SEND_ATTEMPTS) next = (await orchestrator.stop(id, "The studio stayed busy", "system:chat", "operator").catch(() => null)) as Op | null;
      else if (op.next_attempt_at && Date.parse(op.next_attempt_at) <= now) next = (await orchestrator.submit(id).catch(() => null)) as Op | null;
    } else {
      next = (await orchestrator.refresh(id).catch(() => null)) as Op | null;
    }
    if (next) op = next;
  }
  const all = op.project_ref ? await projectOperations(userId, op.project_ref) : [op];
  return publicOperation(op as Op, Math.max(1, all.findIndex((o) => o.id === op!.id) + 1));
}

export type { Operation };
