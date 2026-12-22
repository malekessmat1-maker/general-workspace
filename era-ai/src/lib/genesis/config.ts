/**
 * Genesis (Phase 5 autonomous editor) behind a flag. GENESIS_MODE sets everyone's default:
 *   off    (default) Era never calls Genesis.
 *   shadow Genesis runs beside Era's own pipeline; the customer never sees its result (comparison only).
 *   on     Genesis results may be shown. Not allowed while GENESIS_RELEASE_GATES != "passed".
 * GENESIS_PRIVATE_TESTING=1 lets "on" work before the gates pass, but only on one machine: the site and Genesis
 * must both be on loopback addresses, so the switch does nothing on a deployed site.
 * Genesis is configured only when GENESIS_API_URL and GENESIS_SERVICE_KEY are both set.
 */
export type GenesisMode = "off" | "shadow" | "on";
export const GENESIS_MODES: readonly GenesisMode[] = ["off", "shadow", "on"];
export type GenesisConfig = { url: string; key: string; mode: GenesisMode; timeoutMs: number };

export function parseGenesisMode(v: string | undefined | null): GenesisMode {
  const m = (v ?? "").trim().toLowerCase();
  return (GENESIS_MODES as readonly string[]).includes(m) ? (m as GenesisMode) : "off";
}

/** "on" falls back to "shadow" until the release gates are recorded as passed: launch needs explicit approval. */
export function effectiveMode(mode: GenesisMode, gates: string | undefined): GenesisMode {
  return mode === "on" && (gates ?? "").trim() !== "passed" ? "shadow" : mode;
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

export function genesisConfig(env: Record<string, string | undefined> = process.env): GenesisConfig | null {
  const url = env.GENESIS_API_URL?.trim().replace(/\/+$/, "");
  const key = env.GENESIS_SERVICE_KEY?.trim();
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
  return { url, key, mode, timeoutMs: Number.isFinite(t) && t > 0 ? Math.min(t, 120_000) : 20_000 };
}
