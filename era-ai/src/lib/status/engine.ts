/**
 * Is Era's editing engine up? Transcription, planning and rendering run on Era's own machine through tunnels, and
 * it is sometimes offline. The chat asks /api/status before it creates a paid job, so a customer isn't charged for a
 * job that can't run. Safe to import in the browser (no server-only code).
 */

export type StatusService = { service: string; state: "operational" | "degraded" | "down" };

/** The services a chat job needs: rendering (Era Box) and planning (Epoch). */
export const ENGINE_SERVICES = ["render", "planning"] as const;

export const ENGINE_OFFLINE_MESSAGE = "Era's editing engine is offline right now — you haven't been charged. Try again later.";

/** The engine services that are down in a /api/status response (empty when they're up, or the response is unreadable). */
export function engineDown(body: unknown): string[] {
  const services = (body as { services?: StatusService[] } | null)?.services;
  if (!Array.isArray(services)) return [];
  return services.filter((s) => (ENGINE_SERVICES as readonly string[]).includes(s.service) && s.state === "down").map((s) => s.service);
}

/**
 * Asks /api/status whether the engine is up. Returns the down services, or [] when it's up or the check itself
 * couldn't be made (an unknown state never blocks a send: the job's own refund-on-failure covers that case).
 */
export async function checkEngine(fetcher: typeof fetch = fetch, timeoutMs = 40_000): Promise<string[]> {
  try {
    const res = await fetcher("/api/status", { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return [];
    return engineDown(await res.json());
  } catch {
    return [];
  }
}

/** The overall state of a status page: the worst of the live checks and any incident that is still open. */
export function overallState(
  checks: readonly { state: "operational" | "degraded" | "down" }[],
  incidents: readonly { state: "degraded" | "down"; resolved_at: string | null }[] = [],
): "operational" | "degraded" | "down" {
  const open = incidents.filter((i) => !i.resolved_at);
  const states = [...checks.map((c) => c.state), ...open.map((i) => i.state)];
  return states.includes("down") ? "down" : states.includes("degraded") ? "degraded" : "operational";
}
