import "server-only";
import { getBoxLauncher } from "@/lib/box";
import { createEpochClient } from "@/lib/epoch/client";
import { epochConfig, epochDefaultFeatures } from "@/lib/epoch/server";
import { notifyOps } from "@/lib/notify";
import { readDay } from "@/lib/ops/metrics";
import { utcDay, type Step } from "@/lib/ops/metrics-core";
import { getStorage } from "@/lib/storage";
import { serverRpc } from "@/lib/supabase/server";

/**
 * The public status page's checks. Each is a real request to the service, with a timeout:
 *   render    Era Box answers and its render image is ready (GET /v1/image), plus the last two hours' render failures.
 *   planning  Epoch's API answers Era's own credentials (GET /v1/health/deep; older Epoch: /v1/health), plus the last
 *             two hours' plan failures.
 *   voice     Epoch's voice catalogue answers with its samples (GET /v1/voices/library).
 *   uploads   Era's file storage takes a small write and reads it back.
 * Failures in the last two hours come from the pipeline's own metrics (lib/ops/metrics.ts).
 */

export type ServiceId = "render" | "voice" | "planning" | "uploads";
export type State = "operational" | "degraded" | "down";
export type Check = { service: ServiceId; state: State; latency_ms: number | null; detail: string | null };

export const SERVICE_LABEL: Record<ServiceId, string> = { render: "Rendering", planning: "Editing and planning", voice: "Voiceovers", uploads: "Uploads" };

/** Slower than this is "degraded". Era Box and Epoch's voice catalogue can take several seconds when they start cold. */
const SLOW_MS = 12_000;

async function timed<T>(run: () => Promise<T>, ms: number): Promise<{ value: T | null; ms: number; error: string | null }> {
  const t = Date.now();
  try {
    const value = await Promise.race([run(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timed out")), ms))]);
    return { value, ms: Date.now() - t, error: null };
  } catch (err) {
    return { value: null, ms: Date.now() - t, error: (err as Error).message };
  }
}

/** Failures of a pipeline step in the last two hours: degraded at 30% (5+ runs), down at 80%. */
async function recentFailures(step: Step): Promise<{ state: State; detail: string | null }> {
  try {
    const since = Date.now() - 2 * 3600_000;
    const days = [await readDay(utcDay()), await readDay(utcDay(new Date(Date.now() - 86_400_000)))];
    const evs = days.flatMap((d) => d.events).filter((e) => e.step === step && Date.parse(e.at) >= since);
    const failed = evs.filter((e) => !e.ok).length;
    if (evs.length < 5) return { state: "operational", detail: null };
    const share = failed / evs.length;
    if (share >= 0.8) return { state: "down", detail: `${failed} of the last ${evs.length} failed` };
    if (share >= 0.3) return { state: "degraded", detail: `${failed} of the last ${evs.length} failed` };
    return { state: "operational", detail: null };
  } catch {
    return { state: "operational", detail: null };
  }
}

const worst = (a: State, b: State): State => (a === "down" || b === "down" ? "down" : a === "degraded" || b === "degraded" ? "degraded" : "operational");

async function checkRender(): Promise<Check> {
  const r = await timed(() => getBoxLauncher().prepare("render"), 25_000);
  const base: State = r.error ? "down" : r.ms > SLOW_MS ? "degraded" : "operational";
  const recent = await recentFailures("render");
  return { service: "render", state: worst(base, recent.state), latency_ms: r.ms, detail: r.error ? "The renderer isn't answering" : recent.detail ? `Renders: ${recent.detail}` : null };
}

async function checkPlanning(): Promise<Check> {
  const cfg = epochConfig();
  if (!cfg) return { service: "planning", state: "operational", latency_ms: null, detail: null };
  const r = await timed(async () => {
    const h = await createEpochClient({ url: cfg.url, token: cfg.token }).deepHealth(8_000);
    if (!h.healthy) throw new Error(`HTTP ${h.status ?? "error"}`);
    return true;
  }, 9_000);
  const base: State = r.error ? "down" : r.ms > SLOW_MS ? "degraded" : "operational";
  const recent = await recentFailures("plan");
  return { service: "planning", state: worst(base, recent.state), latency_ms: r.ms, detail: r.error ? "The editing engine isn't answering" : recent.detail ? `Plans: ${recent.detail}` : null };
}

async function checkVoice(): Promise<Check> {
  const cfg = epochConfig();
  if (!cfg) return { service: "voice", state: "operational", latency_ms: null, detail: null };
  // Nobody can make a voiceover while the feature is off, whatever the catalogue answers.
  if (!epochDefaultFeatures().includes("voice")) return { service: "voice", state: "down", latency_ms: null, detail: "Voiceovers are switched off for now" };
  const r = await timed(async () => {
    const res = await fetch(`${cfg.url.replace(/\/+$/, "")}/v1/voices/library`, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = (await res.json()) as { voices?: { sample_url?: string | null }[] };
    return (j.voices ?? []).length;
  }, 21_000);
  const state: State = r.error ? "down" : r.value === 0 ? "degraded" : r.ms > SLOW_MS ? "degraded" : "operational";
  return { service: "voice", state, latency_ms: r.ms, detail: r.error ? "Voiceovers aren't answering" : r.value === 0 ? "No voices available" : null };
}

async function checkUploads(): Promise<Check> {
  const storage = getStorage();
  if (!storage) return { service: "uploads", state: "down", latency_ms: null, detail: "File storage isn't configured" };
  const r = await timed(async () => {
    await storage.put("ops/status-probe.txt", new TextEncoder().encode(new Date().toISOString()), "text/plain");
    const size = await storage.objectSize("ops/status-probe.txt");
    if (!size) throw new Error("read back failed");
    return true;
  }, 10_000);
  const recent = await recentFailures("upload");
  const base: State = r.error ? "down" : r.ms > SLOW_MS ? "degraded" : "operational";
  return { service: "uploads", state: worst(base, recent.state), latency_ms: r.ms, detail: r.error ? "File storage isn't answering" : recent.detail ? `Uploads: ${recent.detail}` : null };
}

/** The checks that are due; what still stands is taken from the record, made worse by real jobs that failed since. */
export async function runChecks(stands: Map<ServiceId, Check> = new Map()): Promise<{ checks: Check[]; asked: Check[] }> {
  const ask = { render: checkRender, planning: checkPlanning, voice: checkVoice, uploads: checkUploads };
  const asked: Check[] = [];
  const checks = await Promise.all((Object.keys(ask) as ServiceId[]).map(async (id) => {
    const known = stands.get(id);
    if (!known) {
      const c = await ask[id]();
      asked.push(c);
      return c;
    }
    if (id === "voice") return known;
    const recent = await recentFailures(id === "render" ? "render" : "plan");
    return { ...known, state: worst(known.state, recent.state), detail: recent.detail };
  }));
  return { checks, asked };
}

/** An answer about a machine that sleeps is good for half an hour, a bad one for ten minutes: asking wakes it, and that costs money. */
export const STANDS_MS = 30 * 60_000;
export const STANDS_DOWN_MS = 10 * 60_000;
const MACHINES: ServiceId[] = ["render", "planning", "voice"];

/** The recorded answers that still stand, for the services on rented machines. A failure of a real job counts at once all the same. */
export function standing(history: StatusHistory | null, now = Date.now()): Map<ServiceId, Check> {
  const out = new Map<ServiceId, Check>();
  for (const s of history?.services ?? []) {
    const age = s.checked_at ? now - Date.parse(s.checked_at) : Infinity;
    if (!MACHINES.includes(s.service) || !s.state || !(age >= 0 && age < (s.state === "operational" ? STANDS_MS : STANDS_DOWN_MS))) continue;
    out.set(s.service, { service: s.service, state: s.state, latency_ms: s.latency_ms, detail: null });
  }
  return out;
}

let last: { at: number; checks: Check[] } | null = null;

/**
 * The checks, run at most once a minute per server instance; recorded in the status history (once a minute per
 * service, rpc/status.ts), and an email to ops when a service stops being operational. Never throws.
 */
export async function currentChecks(): Promise<Check[]> {
  if (last && Date.now() - last.at < 60_000) return last.checks;
  const { checks, asked } = await runChecks(standing(await statusHistory()));
  last = { at: Date.now(), checks };
  try {
    const r = await serverRpc<{ opened: { service: ServiceId; state: State; summary: string }[]; closed: ServiceId[] }>("server_status_record", { p_checks: asked });
    for (const o of r.opened) {
      await notifyOps(`Era status: ${SERVICE_LABEL[o.service] ?? o.service} is ${o.state}`, `${SERVICE_LABEL[o.service] ?? o.service}: ${o.summary}\n\nSee /status and /admin/status.`, `status-${o.service}`);
    }
    for (const c of r.closed) console.info(`[status] ${c} is operational again`);
  } catch (err) {
    console.error("[status] couldn't record checks:", (err as Error).message);
  }
  return checks;
}

export type StatusHistory = {
  services: { service: ServiceId; state: State | null; latency_ms: number | null; checked_at: string | null }[];
  incidents: { service: ServiceId; state: "degraded" | "down"; summary: string; started_at: string; resolved_at: string | null }[];
};

export async function statusHistory(): Promise<StatusHistory | null> {
  return serverRpc<StatusHistory>("server_status_get", {}).catch(() => null);
}
