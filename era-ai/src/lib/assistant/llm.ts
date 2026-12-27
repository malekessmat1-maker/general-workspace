import { KNOWLEDGE } from "../assistant.ts";
import { factsText, type JobFacts } from "./facts.ts";

/**
 * VIVI's optional free language model: Cloudflare Workers AI through the Worker's `AI` binding (no API key, no paid
 * vendor). Used only for questions the fact sheet and the FAQ can't answer, and only when all of these hold:
 *   - ERA_ASSISTANT_LLM is "workers-ai" (off by default),
 *   - the Worker has the AI binding (wrangler.jsonc "ai": {"binding": "AI"}),
 *   - the durable daily budget (Convex server_assistant_llm_take) grants a call — ERA_ASSISTANT_LLM_DAILY_CAP, default
 *     150 calls a day across every customer. If the budget can't be reached the model is not called.
 * The reply is grounded in the fact sheet and Era's FAQ, and never names a vendor or model.
 */

export const DEFAULT_DAILY_CAP = 150;
export const MODEL = "@cf/meta/llama-3.1-8b-instruct";

type AiBinding = { run: (model: string, input: unknown) => Promise<unknown> };
export type Turn = { role: "user" | "assistant"; text: string };
export type LlmDeps = {
  env: Record<string, string | undefined>;
  /** The AI binding, or null (not on a Worker, or not bound). */
  ai: () => Promise<AiBinding | null>;
  /** Takes one call from today's budget; false when it's used up or the budget store can't be reached. */
  take: (cap: number) => Promise<boolean>;
};

export function llmEnabled(env: Record<string, string | undefined>): boolean {
  return env.ERA_ASSISTANT_LLM === "workers-ai";
}

export function dailyCap(env: Record<string, string | undefined>): number {
  const n = Number(env.ERA_ASSISTANT_LLM_DAILY_CAP);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 10_000) : DEFAULT_DAILY_CAP;
}

const VENDORS =
  /\b(llama[\w.-]*|meta(?: ai)?|cloudflare|workers ai|openai|chat ?gpt|gpt-?[\w.]*|claude|anthropic|gemini|google ai|mistral|qwen|hugging ?face|deepseek|epoch|language model|large language model|llm)\b/gi;

/** Removes vendor and model names (customers only ever see Era and VIVI). */
export function scrubVendors(text: string): string {
  return text
    .replace(/\bas an ai( language)? model,?\s*/gi, "")
    .replace(VENDORS, (m) => (/epoch/i.test(m) ? "Era's editing engine" : /model|llm/i.test(m) ? "assistant" : "Era"))
    .replace(/\bEra(?:\s+Era)+\b/g, "Era")
    .trim();
}

export function systemPrompt(facts: JobFacts | null): string {
  return [
    "You are VIVI, the assistant inside Era, a video editing studio. Answer the customer's question truthfully, briefly (at most 4 sentences), in the language they wrote in (English, Arabic or Franco-Arabic).",
    "Use ONLY the facts below. If the facts don't say, say you don't know and suggest what they can do in Era. Never invent features, prices or what an edit contains.",
    "Never name any AI vendor, model or provider. Never promise that something was done unless the facts say it was. Answering questions is free; never say a question costs credits.",
    "",
    "THIS CHAT'S EDIT:",
    factsText(facts),
    "",
    "ERA FACTS:",
    ...KNOWLEDGE.map((e) => `- ${e.answer}`),
  ].join("\n");
}

/** The model's answer, or null (disabled, unbound, over budget, failed or empty). Never throws. */
export async function llmAnswer(message: string, facts: JobFacts | null, history: readonly Turn[], deps: LlmDeps): Promise<string | null> {
  if (!llmEnabled(deps.env)) return null;
  try {
    const ai = await deps.ai();
    if (!ai) return null;
    if (!(await deps.take(dailyCap(deps.env)))) return null;
    const messages = [
      { role: "system", content: systemPrompt(facts) },
      ...history.slice(-6).map((t) => ({ role: t.role, content: t.text.slice(0, 1_000) })),
      { role: "user", content: message.slice(0, 2_000) },
    ];
    const out = (await ai.run(MODEL, { messages, max_tokens: 320, temperature: 0.2 })) as { response?: unknown } | null;
    const text = typeof out?.response === "string" ? scrubVendors(out.response) : "";
    return text ? text.slice(0, 1_500) : null;
  } catch {
    return null;
  }
}
