import "server-only";
import { after } from "next/server";
import { createEpochClient, type EpochClient } from "@/lib/epoch/client";
import { epochConfig } from "@/lib/epoch/server";
import type { EpochRun } from "@/lib/epoch/planner";
import { serverRpc } from "@/lib/supabase/server";
import type { JobRow } from "@/lib/claude/service";
import { DEFAULT_ON_TERMS, defaultOnFor, planSignal, plannerOf, trimmed, type TrainingSignal } from "./signals";

/**
 * Sends edit signals to Epoch (lib/training/signals.ts). Never in the way of the customer: each send happens after the
 * response where Next allows it, has a short timeout, and any failure is only logged. Epoch keeps a signal only for a
 * customer who allows it; ERA_TRAINING_SIGNALS=off stops sending altogether.
 */
function client(deleting = false): EpochClient | null {
  // A delete is always passed on, even with sending switched off: what was kept before must still go.
  if (process.env.ERA_TRAINING_SIGNALS === "off" && !deleting) return null;
  const cfg = epochConfig();
  return cfg ? createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 8_000 }) : null;
}

function later(run: () => Promise<void>): void {
  const safe = () => run().catch((err) => console.error("[training] signal not sent:", (err as Error)?.message ?? String(err)));
  try {
    after(safe);
  } catch {
    void safe(); // outside a request (scripts, tests)
  }
}

export function sendSignal(userId: string, signal: TrainingSignal | null): void {
  const c = client();
  if (!c || !signal) return;
  later(async () => {
    await c.trainingEvent(userId, trimmed(signal));
  });
}

/** A plan finished (finishJob): which planner made it, then its signal. `tokensSpent`: Claude was billed for it. */
export function planFinished(job: JobRow, tokensSpent: boolean): void {
  if (!client() || job.status !== "succeeded" || (job.job_type !== "export" && job.job_type !== "revision")) return;
  later(async () => {
    const run = job.input.manual ? null : await serverRpc<EpochRun | null>("server_epoch_run", { p_job_id: job.id }).catch(() => null);
    const planner = plannerOf(job, { epochUsed: Boolean(run?.used), tokensSpent });
    const signal = planSignal(job, planner, run?.epoch_timeline_id ?? null);
    const c = client();
    if (c && signal) await c.trainingEvent(job.user_id, trimmed(signal));
  });
}

/** The customer asked for the video, or downloaded it. */
export function exportUsed(userId: string, exportId: string, planJobId: string, kind: "render" | "download"): void {
  sendSignal(userId, { export_id: exportId, job_id: planJobId, kind, planner: "unknown", document: {} });
}

/** The customer deleted something: Epoch deletes what it kept of it (whatever the setting says). */
export function exportDeleted(userId: string, exportId: string): void {
  const c = client(true);
  if (!c) return;
  later(async () => {
    await c.forgetExport(userId, exportId);
  });
}

/**
 * The customer deleted their account: Epoch deletes everything it kept for them. Awaited (not after the response) and
 * tried twice, because nothing later would remind us; false when it couldn't be done (logged).
 */
export async function accountDeleted(userId: string): Promise<boolean> {
  const c = client(true);
  if (!c) return true;
  for (let i = 0; i < 2; i++) {
    try {
      await c.forgetAccount(userId);
      return true;
    } catch (err) {
      console.error("[training] account data not deleted yet:", (err as Error)?.message ?? String(err));
    }
  }
  return false;
}

/** Process-wide memory of who has a choice on record, so the check costs one Epoch call per customer per isolate. */
const decided = new Map<string, number>();

/**
 * "Help improve Era's editor" starts on for customers outside the EU/EEA, the UK and Switzerland (their country from
 * Cloudflare's CF-IPCountry header); there it stays off until they turn it on. A choice the customer made (on or off)
 * is never changed. Called when a customer starts an edit.
 */
export function ensureDefaultChoice(userId: string, country: string | null): void {
  const c = client();
  if (!c || !defaultOnFor(country)) return;
  const seen = decided.get(userId);
  if (seen && Date.now() - seen < 6 * 3600_000) return;
  later(async () => {
    const t = await c.training(userId);
    if (t.terms_version === null) await c.setTraining(userId, true, DEFAULT_ON_TERMS);
    decided.set(userId, Date.now());
    if (decided.size > 50_000) decided.clear();
  });
}
