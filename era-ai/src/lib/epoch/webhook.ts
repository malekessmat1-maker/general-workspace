import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifying Epoch's webhook deliveries (Epoch docs/webhooks.md):
 *   Epoch-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>." + raw body)>[,v1=…]
 * The key is the whole secret string (whsec_…) as UTF-8. Several v1= values are sent while a secret is being rotated;
 * any one matching any configured secret is enough. Timestamps more than 300 s from now are rejected (replays), and
 * the signature is compared in constant time against the raw request bytes, never re-serialised JSON.
 */

export const SIGNATURE_TOLERANCE_SECONDS = 300;

export type SignatureCheck = { ok: true; t: number } | { ok: false; code: "missing_signature" | "malformed_signature" | "timestamp_out_of_range" | "invalid_signature" | "no_secret" };

/** EPOCH_WEBHOOK_SECRET: one secret, or several separated by commas (old and new while rotating). */
export function webhookSecrets(raw: string | undefined | null): string[] {
  return (raw ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export function signPayload(secret: string, t: number, rawBody: string | Uint8Array): string {
  const h = createHmac("sha256", Buffer.from(secret, "utf8"));
  h.update(`${t}.`);
  h.update(typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody);
  return h.digest("hex");
}

export function verifySignature(
  rawBody: string | Uint8Array,
  header: string | null | undefined,
  secrets: readonly string[],
  nowSeconds: number = Math.floor(Date.now() / 1000),
): SignatureCheck {
  if (!secrets.length) return { ok: false, code: "no_secret" };
  if (!header) return { ok: false, code: "missing_signature" };
  let t: number | null = null;
  const sigs: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "t" && /^\d{1,12}$/.test(v)) t = Number(v);
    else if (k === "v1" && /^[0-9a-f]{64}$/i.test(v)) sigs.push(v.toLowerCase());
  }
  if (t === null || !sigs.length) return { ok: false, code: "malformed_signature" };
  if (Math.abs(nowSeconds - t) > SIGNATURE_TOLERANCE_SECONDS) return { ok: false, code: "timestamp_out_of_range" };
  let match = false;
  for (const secret of secrets) {
    const expected = Buffer.from(signPayload(secret, t, rawBody), "hex");
    for (const s of sigs) {
      // every comparison runs (no early exit), each in constant time
      if (timingSafeEqual(expected, Buffer.from(s, "hex"))) match = true;
    }
  }
  return match ? { ok: true, t } : { ok: false, code: "invalid_signature" };
}

/** `user_id`: whose job it was (Epoch's Era-wide endpoint). A cross-check only, never trusted to pick a user. */
export type EpochEvent = { id: string; type: string; created_at?: string; user_id?: unknown; data: Record<string, unknown> };

/** The event's user_id when it is a plausible Epoch user id, else null (then nothing is cross-checked). */
export function eventUserId(e: EpochEvent): string | null {
  const u = e.user_id;
  return typeof u === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(u) ? u : null;
}

/** What an event means for one of Era's Epoch jobs: which Epoch job it is about and the state it reached. */
export function eventUpdate(e: EpochEvent): { epochJobId: string; status: "succeeded" | "failed"; result: unknown; error: string | null; progress: number | null } | null {
  const d = e.data ?? {};
  const str = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length <= 80 ? v : null);
  const err = (v: unknown) => (typeof v === "string" ? v.slice(0, 500) : null);
  switch (e.type) {
    case "job.succeeded":
    case "dub.succeeded":
    case "speech.succeeded": {
      const id = str(d.id);
      return id ? { epochJobId: id, status: "succeeded", result: d.result ?? null, error: null, progress: 1 } : null;
    }
    case "job.failed": {
      const id = str(d.id);
      return id ? { epochJobId: id, status: "failed", result: null, error: err(d.error) ?? "Epoch couldn't finish this job.", progress: null } : null;
    }
    case "export.succeeded": {
      const id = str(d.id);
      // no download link in events (Epoch leaves it out on purpose); Era fetches a fresh one on download
      return id ? { epochJobId: id, status: "succeeded", result: { export_id: id, render: d.render ?? null }, error: null, progress: 1 } : null;
    }
    case "export.failed": {
      const id = str(d.id);
      return id ? { epochJobId: id, status: "failed", result: null, error: err(d.error) ?? "The export failed.", progress: null } : null;
    }
    case "voice.ready": {
      const id = str(d.job_id);
      return id ? { epochJobId: id, status: "succeeded", result: { verified: true, voice_id: d.id ?? null }, error: null, progress: 1 } : null;
    }
    default:
      return null; // asset.*, webhook.test and anything newer: nothing to update
  }
}
