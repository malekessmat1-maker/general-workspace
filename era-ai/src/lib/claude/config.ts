/**
 * The old editor has no key of Era's own any more: no setting, whatever its name, makes it call Claude. What it sent
 * (transcripts, stills, requests) never goes to Anthropic on Era's account. Era's engine plans; where it gives no plan the
 * job fails and its credits come back. The only call on Era's key is the restricted chat (src/lib/genesis/claude).
 *   MOCK_CLAUDE=true    no network: a simulated Claude answers every call
 * A customer's own saved key (byok.ts) is separate and stays theirs.
 */
export type ClaudeConfig = { mode: "off"; reason: string } | { mode: "mock" };

export function claudeConfig(env: Record<string, string | undefined> = process.env): ClaudeConfig {
  if (env.MOCK_CLAUDE === "true") return { mode: "mock" };
  return { mode: "off", reason: "Era's engine plans; the old editor does not call Claude" };
}
