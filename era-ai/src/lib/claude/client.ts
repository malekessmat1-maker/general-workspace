import Anthropic from "@anthropic-ai/sdk";
import type { ClaudeConfig } from "./config.ts";
import { ClaudeCallError } from "./errors.ts";
import { createMockClaude } from "./mock.ts";

export { ClaudeCallError };

/** What the service needs from Claude; the live client and the mock both provide it. */
export type ClaudeClient = {
  send(request: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
  /** Exact input tokens for a request on its model (free, separate rate limit). */
  countTokens(request: Anthropic.MessageCreateParamsNonStreaming): Promise<number>;
};

function classify(err: unknown): ClaudeCallError {
  if (err instanceof ClaudeCallError) return err;
  if (err instanceof Anthropic.APIConnectionError) return new ClaudeCallError("Couldn't reach the AI planner.", "unknown");
  if (err instanceof Anthropic.APIError) {
    const status = typeof err.status === "number" ? err.status : undefined;
    if (status !== undefined && status < 500) return new ClaudeCallError(`The AI planner refused the request (${status}).`, "none", status);
    return new ClaudeCallError(`The AI planner had an error (${status ?? "unknown"}).`, "unknown", status);
  }
  return new ClaudeCallError("Something went wrong while planning your edit.", "unknown");
}

export function createLiveClaude(apiKey: string, baseURL: string | undefined): ClaudeClient {
  // Two SDK retries cover 429s and transient 5xx; each call is bounded to 5 minutes.
  // Address and sign-in are said here, so no setting of the site can lead a customer's key elsewhere or add another one.
  const client = new Anthropic({ apiKey, authToken: null, baseURL: baseURL ?? "https://api.anthropic.com", maxRetries: 2, timeout: 5 * 60_000 });
  return {
    async send(request) {
      try {
        return await client.messages.create(request);
      } catch (err) {
        throw classify(err);
      }
    },
    async countTokens(request) {
      const { model, system, messages } = request;
      const res = await client.messages.countTokens({ model, system, messages });
      return res.input_tokens;
    },
  };
}

export function createClaudeClient(config: ClaudeConfig): ClaudeClient | null {
  if (config.mode === "mock") return createMockClaude();
  return null;
}

/** Stands where Era's own client was: nothing is sent, nothing is billed, and the job that came this far fails and is refunded. */
export const closedClaude: ClaudeClient = {
  async send() {
    throw new ClaudeCallError("Era's planner couldn't make a plan right now.", "none");
  },
  async countTokens() {
    throw new ClaudeCallError("Era's planner couldn't make a plan right now.", "none"); // the service then estimates
  },
};
