/**
 * Claude configuration from the environment (set in Vercel, never in code):
 *   ANTHROPIC_API_KEY   the key (Sensitive)
 *   ANTHROPIC_BASE_URL  optional; passed to the client as baseURL (e.g. a gateway)
 *   MOCK_CLAUDE=true    no network: a simulated Claude answers every call
 *   ERA_CLAUDE_PLANNER  "on" lets Claude plan edits and answer as the fallback planner. Anything else: the key pays for
 *                       the prompt rewriter only (lib/rewrite/rewrite.ts) and Era's own engine plans every edit.
 * Mock wins over a key, so a preview with MOCK_CLAUDE=true never spends.
 */
export type ClaudeConfig =
  | { mode: "off"; reason: string }
  | { mode: "mock" }
  /** A key is set, but not for planning: Era's own engine plans, and a job it can't plan fails and is refunded. */
  | { mode: "engine" }
  | { mode: "live"; apiKey: string; baseURL: string | undefined };

export const plannerAllowed = (env: Record<string, string | undefined> = process.env) => env.ERA_CLAUDE_PLANNER?.trim() === "on";

export function claudeConfig(env: Record<string, string | undefined> = process.env): ClaudeConfig {
  if (env.MOCK_CLAUDE === "true") return { mode: "mock" };
  if (!plannerAllowed(env) && (env.ERA_REWRITE_API_KEY?.trim() || env.ANTHROPIC_API_KEY?.trim() || env.CLAUDE_API_KEY?.trim())) return { mode: "engine" };
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return { mode: "off", reason: "ANTHROPIC_API_KEY is not set" };
  const baseURL = env.ANTHROPIC_BASE_URL?.trim() || undefined;
  if (baseURL) {
    try {
      const u = new URL(baseURL);
      if (u.protocol !== "https:" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") return { mode: "off", reason: "ANTHROPIC_BASE_URL must use https" };
    } catch {
      return { mode: "off", reason: "ANTHROPIC_BASE_URL is not a valid URL" };
    }
  }
  return { mode: "live", apiKey, baseURL };
}
