import Anthropic from "@anthropic-ai/sdk";
import { SCHEMA, SYSTEM } from "./contract.ts";

/**
 * The only call to Claude on Era's account. It gets the message the customer typed and a fixed instruction: no film, no
 * transcript, no file, no name, no tools. It says what the message means; the engine checks that and does the work.
 * One message is one call: nothing is tried again and nobody else is asked, because a call without an answer may have been paid.
 */
export const KEY_NAME = "GENESIS_CLAUDE_API_KEY";
export const SWITCH_NAME = "GENESIS_CLAUDE_CHAT";
export const MODELS = ["claude-opus-5-6", "claude-sonnet-5-6"] as const;
export const MOST_OUT = 3_000;
/** The longest message in characters; the chat box takes no more either. */
export const LONGEST = 2_000;
const WAIT_MS = 12_000;

export type ChatConfig = { key: string };
/** What the engine is told about a call. `unpaid`: it cannot have cost anything. */
export type Asked =
  | { outcome: "answered"; text: string; stop: string; model: string; tokens_in: number; tokens_out: number }
  | { outcome: "failed"; why: string; unpaid: boolean };

/** Off unless the switch says "on" and the key is there. Settings that would lead a message elsewhere, or add something to it, close it. */
export function chatConfig(env: Record<string, string | undefined> = process.env): ChatConfig | null {
  if (env[SWITCH_NAME]?.trim() !== "on") return null;
  if (env.ANTHROPIC_BASE_URL?.trim() || env.ANTHROPIC_CUSTOM_HEADERS?.trim()) return null;
  const key = env[KEY_NAME]?.trim() ?? "";
  return /^[!-~]{20,400}$/.test(key) ? { key } : null;
}

const count = (n: unknown) => (typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0);

export async function askClaude(message: string, model: string, cfg: ChatConfig, fetcher: typeof fetch = fetch): Promise<Asked> {
  if (!(MODELS as readonly string[]).includes(model) || !message || message.length > LONGEST) return { outcome: "failed", why: "not_allowed", unpaid: true };
  try {
    const client = new Anthropic({ apiKey: cfg.key, authToken: null, baseURL: "https://api.anthropic.com", maxRetries: 0, timeout: WAIT_MS, logLevel: "off", fetch: fetcher });
    const r = await client.messages.create({
      model, max_tokens: MOST_OUT, system: SYSTEM, messages: [{ role: "user", content: message }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA as unknown as Record<string, unknown> } },
    });
    const u = r.usage;
    return {
      outcome: "answered", stop: String(r.stop_reason), model: String(r.model),
      text: r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").slice(0, 8_000),
      tokens_in: count(u?.input_tokens) + count(u?.cache_read_input_tokens) + count(u?.cache_creation_input_tokens), tokens_out: count(u?.output_tokens),
    };
  } catch (e) {
    // what an error says may hold the message, so only its kind is kept
    if (e instanceof Anthropic.APIConnectionTimeoutError) return { outcome: "failed", why: "timeout", unpaid: false };
    if (e instanceof Anthropic.APIError && typeof e.status === "number") {
      const why = e.status === 401 || e.status === 403 ? "key_refused" : e.status === 429 ? "rate_limited" : e.status < 500 ? "refused" : "unavailable";
      return { outcome: "failed", why, unpaid: e.status < 500 };
    }
    return { outcome: "failed", why: "failed", unpaid: false };
  }
}
