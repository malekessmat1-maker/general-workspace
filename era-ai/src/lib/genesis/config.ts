/**
 * Genesis (Phase 5 autonomous editor) behind a flag. GENESIS_MODE sets everyone's default:
 *   off    (default) Era never calls Genesis.
 *   shadow Genesis runs beside Era's own pipeline; the customer never sees its result (comparison only).
 *   invite The editor is open to admins and to the people in GENESIS_INVITED only; everyone else gets "not found". Not
 *          allowed while GENESIS_RELEASE_GATES is neither "invite" nor "passed".
 *   on     Genesis results may be shown. Not allowed while GENESIS_RELEASE_GATES != "passed".
 * GENESIS_INVITED is a secret of the deployed site, never a file: sign-in emails or account ids, separated by commas,
 * spaces or new lines. Only the first GENESIS_INVITED_MOST of them count (25 when unset, 0 closes the door).
 * GENESIS_PRIVATE_TESTING=1 lets "on" work before the gates pass, but only on one machine: the site and Genesis
 * must both be on loopback addresses, so the switch does nothing on a deployed site.
 * Genesis is configured only when GENESIS_API_URL is set and there is a key: GENESIS_SERVICE_KEY, or, when the engine
 * runs on the same computer as Era Box, one worked out from the secret the two already share (engineKeyFrom).
 */
import { createHmac } from "node:crypto";

export type GenesisMode = "off" | "shadow" | "invite" | "on";
export const GENESIS_MODES: readonly GenesisMode[] = ["off", "shadow", "invite", "on"];
export type GenesisConfig = { url: string; key: string; mode: GenesisMode; timeoutMs: number; invited?: ReadonlySet<string> };
export const INVITED_MOST = 25;

export function parseGenesisMode(v: string | undefined | null): GenesisMode {
  const m = (v ?? "").trim().toLowerCase();
  return (GENESIS_MODES as readonly string[]).includes(m) ? (m as GenesisMode) : "off";
}

/** "on" and "invite" fall back to "shadow" until their gates are recorded: each opening needs explicit approval. */
export function effectiveMode(mode: GenesisMode, gates: string | undefined): GenesisMode {
  const passed = (gates ?? "").trim();
  if (mode === "on") return passed === "passed" ? "on" : "shadow";
  if (mode === "invite") return passed === "passed" || passed === "invite" ? "invite" : "shadow";
  return mode;
}

/** Who is invited, in small letters. A limit that is not a whole number is a mistake, and then nobody is. */
export function invitedPeople(list: string | undefined, most: string | undefined): ReadonlySet<string> {
  const asked = (most ?? "").trim();
  const limit = asked === "" ? INVITED_MOST : /^\d{1,4}$/.test(asked) ? Number(asked) : 0;
  const all = new Set((list ?? "").toLowerCase().split(/[\s,;]+/).filter(Boolean));
  return new Set([...all].slice(0, limit));
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

function isLoopback(url: string | undefined): boolean {
  try {
    return LOOPBACK.has(new URL(url ?? "").hostname);
  } catch {
    return false;
  }
}

/** True only when the owner asked for private testing and nothing involved is reachable from another machine. */
export function privateTesting(env: Record<string, string | undefined> = process.env): boolean {
  return (
    env.GENESIS_PRIVATE_TESTING === "1" &&
    !env.VERCEL &&
    isLoopback(env.GENESIS_API_URL?.trim()) &&
    isLoopback(env.NEXT_PUBLIC_SITE_URL?.trim())
  );
}

/**
 * The engine's key from Era Box's secret: a key of its own (knowing it does not give the box's secret), so nobody has to
 * carry a second secret between the owner's computer and the site. scripts/genesis-local/launch.py (Epoch repository,
 * engine_key) works out the same one; both sides test it against the same example.
 */
export function engineKeyFrom(boxSecret: string | undefined): string {
  const secret = boxSecret?.trim() ?? "";
  return secret.length >= 32 ? createHmac("sha256", secret).update("era-engine-service-key/1").digest("hex") : "";
}

export function genesisConfig(env: Record<string, string | undefined> = process.env): GenesisConfig | null {
  const url = env.GENESIS_API_URL?.trim().replace(/\/+$/, "");
  const key = env.GENESIS_SERVICE_KEY?.trim() || engineKeyFrom(env.ERA_BOX_SECRET);
  if (!url || !key) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  // Plain http only for a service on this machine or the private network name "genesis".
  const local = ["127.0.0.1", "localhost", "[::1]", "genesis"].includes(parsed.hostname);
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) return null;
  const asked = parseGenesisMode(env.GENESIS_MODE);
  const mode = privateTesting(env) ? asked : effectiveMode(asked, env.GENESIS_RELEASE_GATES);
  const t = Number(env.GENESIS_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(t) && t > 0 ? Math.min(t, 120_000) : 20_000;
  if (mode !== "invite") return { url, key, mode, timeoutMs };
  return { url, key, mode, timeoutMs, invited: invitedPeople(env.GENESIS_INVITED, env.GENESIS_INVITED_MOST) };
}
