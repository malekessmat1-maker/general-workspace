/**
 * Claude configuration from the environment (set in Vercel, never in code):
 *   ANTHROPIC_API_KEY   the key (Sensitive)
 *   ANTHROPIC_BASE_URL  optional; passed to the client as baseURL (e.g. a gateway)
 *   MOCK_CLAUDE=true    no network: a simulated Claude answers every call
 * Mock wins over a key, so a preview with MOCK_CLAUDE=true never spends.
 */
export type ClaudeConfig =
  | { mode: "off"; reason: string }
  | { mode: "mock" }
  | { mode: "live"; apiKey: string; baseURL: string | undefined };

export function claudeConfig(env: Record<string, string | undefined> = process.env): ClaudeConfig {
  if (env.MOCK_CLAUDE === "true") return { mode: "mock" };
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
