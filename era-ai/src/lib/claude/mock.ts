import type Anthropic from "@anthropic-ai/sdk";
import { ClaudeCallError } from "./errors.ts";

/**
 * A simulated Claude for MOCK_CLAUDE=true and the tests: no network, no spend.
 * It counts about four characters per token (1,500 per image), simulates the prompt cache
 * (the first request with a prefix writes it, later ones read it) and answers with a valid
 * plan for the job type. A request containing "[mock:refusal]", "[mock:timeout]" or
 * "[mock:bad_request]" fails that way, so failure paths can be tried by hand.
 */

type Block = { type: string; text?: string; cache_control?: unknown };
const IMAGE_TOKENS = 1_500;
const tokensOf = (b: Block) => (b.type === "image" ? IMAGE_TOKENS : Math.ceil((b.text ?? "").length / 4));

export function createMockClaude(opts: { latencyMs?: number } = {}) {
  const cached = new Set<string>();
  let calls = 0;

  function blocks(request: Anthropic.MessageCreateParamsNonStreaming): Block[] {
    const system = (typeof request.system === "string" ? [{ type: "text", text: request.system }] : (request.system ?? [])) as Block[];
    const user = request.messages.flatMap((m) => (typeof m.content === "string" ? [{ type: "text", text: m.content }] : (m.content as Block[])));
    return [...system, ...user];
  }

  return {
    get calls() {
      return calls;
    },
    async countTokens(request: Anthropic.MessageCreateParamsNonStreaming): Promise<number> {
      return blocks(request).reduce((n, b) => n + tokensOf(b), 0);
    },
    async send(request: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> {
      calls++;
      if (opts.latencyMs) await new Promise((r) => setTimeout(r, opts.latencyMs));
      const all = blocks(request);
      const text = all.map((b) => b.text ?? "").join("\n");
      if (text.includes("[mock:timeout]")) throw new ClaudeCallError("Couldn't reach the AI planner.", "unknown");
      if (text.includes("[mock:bad_request]")) throw new ClaudeCallError("The AI planner refused the request (400).", "none", 400);

      // Cache: walk the prefix; each breakpoint either reads an entry or writes a new one.
      let key = request.model;
      let pending = 0;
      let read = 0;
      let written = 0;
      for (const b of all) {
        key += `|${b.type}:${b.text ?? "img"}`;
        pending += tokensOf(b);
        if (b.cache_control) {
          if (cached.has(key)) read += pending;
          else {
            written += pending;
            cached.add(key);
          }
          pending = 0;
        }
      }
      const refusal = text.includes("[mock:refusal]");
      const type = /Job type: (\w+)/.exec(text)?.[1] ?? "export";
      const plan = refusal ? "" : JSON.stringify(type === "analysis"
        ? { summary: "Simulated analysis.", pace: "fast", styles: ["Vu Blue"], shots: [{ start: 0, end: 3, description: "Opening shot" }], suggestions: ["Open on the result."] }
        : { title: "Simulated edit", duration: 15, clips: [{ in: 0, out: 15 }], captions: [{ start: 0, end: 2, text: "Simulated caption", template: "Vu Blue" }], overlays: [], notes: "Mock mode is on: no model was called." });
      const output = Math.min(Math.ceil(plan.length / 4) + 40, request.max_tokens);
      return {
        id: `msg_mock_${calls}`,
        type: "message",
        role: "assistant",
        model: request.model,
        content: refusal ? [] : [{ type: "text", text: plan, citations: null }],
        stop_reason: refusal ? "refusal" : "end_turn",
        stop_sequence: null,
        usage: { input_tokens: pending, output_tokens: output, cache_creation_input_tokens: written, cache_read_input_tokens: read },
      } as unknown as Anthropic.Message;
    },
  };
}

/**
 * A stand-in transcript (MOCK_CLAUDE): what the sandbox would return for a short English clip, or, for several main
 * clips (names given), the same line once per clip on one joined timeline, with each clip's span.
 */
export function mockTranscript(clipNames: readonly (string | undefined)[] = []): import("./transcript.ts").Transcript {
  const words = "This is a simulated transcript of your footage made without a sandbox".split(" ");
  const len = words.length * 0.4;
  const count = clipNames.length >= 2 ? clipNames.length : 1;
  const r = (n: number) => Math.round(n * 100) / 100;
  const segments = Array.from({ length: count }, (_, k) => ({
    id: k, start: r(k * len), end: r((k + 1) * len), text: words.join(" "),
    words: words.map((word, i) => ({ start: r(k * len + i * 0.4), end: r(k * len + (i + 1) * 0.4), word, probability: 0.99 })),
  }));
  return {
    version: 1, engine: "faster-whisper", model: "small", language: "en", language_probability: 0.99, duration: r(count * len), segments,
    ...(count > 1 ? { clips: clipNames.map((name, k) => ({ start: r(k * len), end: r((k + 1) * len), ...(name ? { name } : {}) })) } : {}),
  };
}
