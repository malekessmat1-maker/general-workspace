import { HAIKU, OPUS, SONNET, type ClaudeModel } from "./models.ts";

/**
 * Anthropic list prices in USD per million tokens (the claude-api reference, cached 2026-10-06).
 * Cache writes (5-minute TTL) cost 1.25× the input price; cache reads have their own price.
 * Claude Haiku 5.5 costs more once a prompt passes 100K tokens. Its cache-read prices are taken
 * as 0.1× its input price (the usual ratio); confirm them on Anthropic's pricing page.
 */
type Price = { input: number; output: number; cacheRead: number };
const PRICES: Record<ClaudeModel, Price> = {
  [OPUS]: { input: 4, output: 20, cacheRead: 0.2 },
  [SONNET]: { input: 2, output: 10, cacheRead: 0.2 },
  [HAIKU]: { input: 0.1, output: 0.5, cacheRead: 0.01 },
};
const HAIKU_LONG: Price = { input: 0.5, output: 2.5, cacheRead: 0.05 };
const HAIKU_LONG_AFTER = 100_000;
export const CACHE_WRITE_MULTIPLIER = 1.25;

export type TokenUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

export function priceFor(model: ClaudeModel, promptTokens: number): Price {
  return model === HAIKU && promptTokens > HAIKU_LONG_AFTER ? HAIKU_LONG : PRICES[model];
}

const usd = (n: number) => Math.round(n * 1e6) / 1e6;
const M = 1_000_000;

/** What a finished call cost, from the usage Anthropic reported. */
export function usageCost(model: ClaudeModel, u: TokenUsage): number {
  const written = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  const p = priceFor(model, u.input_tokens + written + read);
  return usd((u.input_tokens * p.input + written * p.input * CACHE_WRITE_MULTIPLIER + read * p.cacheRead + u.output_tokens * p.output) / M);
}

/** Share of the prompt served from the cache (0–1): cache reads over all input tokens. */
export function cacheHitRatio(u: TokenUsage): number {
  const read = u.cache_read_input_tokens ?? 0;
  const total = u.input_tokens + read + (u.cache_creation_input_tokens ?? 0);
  return total > 0 ? Math.round((read / total) * 1000) / 1000 : 0;
}

/**
 * The most a call can cost: every input token written to the cache (the dearest way to pay for
 * input) plus the full output budget. This is what the governor reserves before sending.
 */
export function worstCaseCost(model: ClaudeModel, inputTokens: number, maxTokens: number): number {
  const p = priceFor(model, inputTokens);
  return Math.ceil(((inputTokens * p.input * CACHE_WRITE_MULTIPLIER + maxTokens * p.output) / M) * 1e6) / 1e6;
}
