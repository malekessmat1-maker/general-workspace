import { DNA_CHOICES, GenesisError, type DnaChoice, type GenesisClient } from "./client.ts";
import type { ManageResult } from "./manage.ts";

/**
 * Era's side of the Genesis style-DNA onboarding (behind GENESIS_MODE, like every Genesis page).
 * The customer answers blind A/B pairs (A, B, Both, Neither or Skip); every click is saved at once by Genesis.
 * A customer may keep several profiles, rename one, move a slider, reset, switch it off, delete it, or make a
 * temporary try-out profile that never learns and expires after a day. Genesis checks ownership again on its side.
 */
export type DnaAction =
  | { kind: "list" }
  | { kind: "pairs" }
  | { kind: "create"; name: string; temporary: boolean }
  | { kind: "get"; id: string }
  | { kind: "answer"; id: string; question: string; choice: DnaChoice; shownLeft: "a" | "b" | null }
  | { kind: "patch"; id: string; name?: string; enabled?: boolean; axes?: Record<string, number> }
  | { kind: "reset"; id: string }
  | { kind: "delete"; id: string };

export const DNA_AXES = ["pace", "energy", "cinematic", "caption_loudness", "graphics", "music", "warmth", "minimalism"] as const;

export async function dna(client: GenesisClient | null, a: DnaAction): Promise<ManageResult> {
  if (!client) return { status: 404, body: { error: "Not found." } };
  try {
    switch (a.kind) {
      case "list":
        return ok({ profiles: await client.dnaList() });
      case "pairs":
        return ok({ pairs: await client.dnaPairs() });
      case "create":
        return { status: 201, body: await client.dnaCreate(a.name, a.temporary) };
      case "get":
        return ok(await client.dnaGet(a.id));
      case "answer":
        return ok(await client.dnaAnswer(a.id, a.question, a.choice, a.shownLeft));
      case "patch":
        return ok(await client.dnaPatch(a.id, { name: a.name, enabled: a.enabled, axes: a.axes }));
      case "reset":
        return ok(await client.dnaReset(a.id));
      case "delete":
        return ok(await client.dnaDelete(a.id));
    }
  } catch (e) {
    if (e instanceof GenesisError) {
      const status = [400, 404, 409, 422].includes(e.status) ? e.status : 502;
      return { status, body: { error: status === 502 ? "The editor is not reachable right now. Try again in a minute." : e.message } };
    }
    return { status: 500, body: { error: "Something went wrong." } };
  }
  return { status: 400, body: { error: "Unknown action." } };
}

function ok(body: unknown): ManageResult {
  return { status: 200, body };
}

const ID = /^dna_[A-Za-z0-9_-]{1,70}$/;

/** POST /api/genesis/dna body -> create. */
export function parseCreate(body: unknown): DnaAction | null {
  const b = (body ?? {}) as { name?: unknown; temporary?: unknown };
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 60) : "My style";
  if (b.temporary !== undefined && typeof b.temporary !== "boolean") return null;
  return { kind: "create", name: name || "My style", temporary: b.temporary === true };
}

/** POST /api/genesis/dna/[id] body -> answer | patch | reset. Anything else is refused before Genesis is called. */
export function parseProfileAction(id: string, body: unknown): DnaAction | null {
  if (!ID.test(id)) return null;
  const b = (body ?? {}) as Record<string, unknown>;
  if (b.action === "reset") return { kind: "reset", id };
  if (b.action === "answer") {
    const q = b.question, c = b.choice, left = b.shownLeft ?? null;
    if (typeof q !== "string" || !/^q\d{1,2}$/.test(q)) return null;
    if (typeof c !== "string" || !(DNA_CHOICES as readonly string[]).includes(c)) return null;
    if (left !== null && left !== "a" && left !== "b") return null;
    return { kind: "answer", id, question: q, choice: c as DnaChoice, shownLeft: left as "a" | "b" | null };
  }
  if (b.action === "patch") {
    const out: DnaAction = { kind: "patch", id };
    if (b.name !== undefined) {
      if (typeof b.name !== "string" || !b.name.trim()) return null;
      out.name = b.name.trim().slice(0, 60);
    }
    if (b.enabled !== undefined) {
      if (typeof b.enabled !== "boolean") return null;
      out.enabled = b.enabled;
    }
    if (b.axes !== undefined) {
      if (!b.axes || typeof b.axes !== "object" || Array.isArray(b.axes)) return null;
      const axes: Record<string, number> = {};
      for (const [k, v] of Object.entries(b.axes as Record<string, unknown>)) {
        if (!(DNA_AXES as readonly string[]).includes(k) || typeof v !== "number" || !Number.isFinite(v)) return null;
        axes[k] = Math.max(-1, Math.min(1, v));
      }
      out.axes = axes;
    }
    return out;
  }
  return null;
}

export function validProfileId(id: string): boolean {
  return ID.test(id);
}
