import "server-only";
import { getStorage } from "@/lib/storage";
import { notifyOps } from "@/lib/notify";
import { addEvent, alertKind, alertText, emptyDay, mayAlert, utcDay, type DayRecord, type OpsEvent, type Step } from "./metrics-core";

/**
 * Timings and failures of the edit pipeline (upload → transcribe → plan → render), kept in the uploads bucket as one
 * small JSON record per day (ops/metrics/<YYYY-MM-DD>.json), read by /admin/status. Steps that fail or run past their
 * threshold email OPS_EMAIL (lib/notify.ts), at most once per kind per 30 minutes.
 *
 * Best effort by design: a metrics or email failure is logged and never affects the customer's edit. The record is
 * read-modify-write, so two events landing in the same instant can drop one of them; for these numbers that is fine.
 */

export const dayKey = (day: string) => `ops/metrics/${day}.json`;

async function readJson<T>(key: string): Promise<T | null> {
  const storage = getStorage();
  const obj = storage ? await storage.open(key).catch(() => null) : null;
  if (!obj) return null;
  try {
    return JSON.parse(await new Response(obj.stream).text()) as T;
  } catch {
    return null;
  }
}

export async function readDay(day: string): Promise<DayRecord> {
  const rec = await readJson<DayRecord>(dayKey(day));
  return rec && Array.isArray(rec.events) ? { day, events: rec.events, alerts: rec.alerts ?? {} } : emptyDay(day);
}

/** Records one step and, when it failed or was slow, alerts the owner. Never throws. */
export async function recordStep(input: { step: Step; job: string; ms: number; ok: boolean; error?: string | null; clips?: number }): Promise<void> {
  try {
    const ms = Math.max(0, Math.round(input.ms));
    const ev: OpsEvent = { at: new Date().toISOString(), step: input.step, job: input.job, ms, ok: input.ok, ...(input.error ? { error: input.error.slice(0, 300) } : {}), ...(input.clips ? { clips: input.clips } : {}) };
    console.log(`[ops] ${ev.step} ${ev.ok ? "ok" : "failed"} ${(ms / 1000).toFixed(1)}s job=${ev.job}${ev.clips ? ` clips=${ev.clips}` : ""}${ev.error ? ` error=${ev.error}` : ""}`);
    const storage = getStorage();
    if (!storage) return;
    const day = utcDay();
    let rec = addEvent(await readDay(day), ev);
    const kind = alertKind(ev);
    let send: { subject: string; text: string } | null = null;
    if (kind && mayAlert(rec, kind)) {
      send = alertText(ev, kind);
      rec = { ...rec, alerts: { ...rec.alerts, [kind]: ev.at } };
    }
    await storage.putRecord(dayKey(day), rec);
    if (send) await notifyOps(send.subject, send.text, ev.job);
  } catch (err) {
    console.error("[ops] metrics not recorded:", (err as Error)?.message ?? String(err));
  }
}

/** The last `days` days, newest first. */
export async function recentDays(days: number): Promise<DayRecord[]> {
  const out: DayRecord[] = [];
  for (let i = 0; i < days; i++) out.push(await readDay(utcDay(new Date(Date.now() - i * 86_400_000))));
  return out;
}
