import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { HAIKU } from "@/lib/claude/models";
import { jsonError, limit, readJson } from "@/lib/http";
import { requirePlanFeature } from "@/lib/plan-access";
import { imagePrompt, pollinationsImageUrl } from "@/lib/render/generate";
import type { RenderAspect } from "../../../../sandbox/render/src/types";

const bodySchema = z.object({
  userPrompt: z.string().trim().min(1).max(1000),
  aspect: z.enum(["9:16", "16:9", "4:5", "1:1"]).optional().default("9:16"),
  width: z.number().int().min(256).max(2048).optional(),
  height: z.number().int().min(256).max(2048).optional(),
  useClaude: z.boolean().optional().default(false),
});

/**
 * Zero-Cost AI Image Generation Endpoint ($0.00 cost -> Cloudflare Flux.1 Schnell Free Tier / Pollinations.ai).
 * Uses zero-cost deterministic diffusion prompt optimization by default (or Claude Haiku when useClaude: true).
 */
export async function POST(req: Request) {
  const limited = limit(req, "generate-image", 20);
  if (limited) return limited;
  // Plan gating (lib/plan-features.ts): ai_shots comes with a plan; checked before any work is done.
  const gated = await requirePlanFeature("ai_shots");
  if (gated) return gated;

  let raw: unknown;
  try {
    raw = await readJson(req, 8_000);
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(400, "Provide a valid userPrompt.");
  }

  const { userPrompt, aspect, width, height, useClaude } = parsed.data;
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;
  let optimizedPromptText = imagePrompt(userPrompt);

  if (useClaude && apiKey) {
    try {
      const anthropic = new Anthropic({ apiKey, timeout: 15_000 });
      const claudeResponse = await anthropic.messages.create({
        model: HAIKU,
        max_tokens: 200,
        messages: [
          {
            role: "user",
            content: `Optimize this prompt for an AI image generator. Output ONLY the optimized prompt text: "${userPrompt}"`,
          },
        ],
      });
      const textBlock = claudeResponse.content.find((b) => b.type === "text");
      if (textBlock && textBlock.type === "text" && textBlock.text.trim()) {
        optimizedPromptText = textBlock.text.trim();
      }
    } catch {
      // Fallback to local prompt enhancer if Claude key is unavailable or rate-limited
    }
  }

  // Try Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell, Free Tier 10,000 neurons/day) if configured
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const cfApiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (cfAccountId && cfApiToken) {
    try {
      const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
      const cfRes = await fetch(cfUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfApiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: optimizedPromptText, num_steps: 4 }),
        signal: AbortSignal.timeout(18_000),
      });
      if (cfRes.ok) {
        const cfJson = (await cfRes.json()) as { result?: { image?: string } };
        if (cfJson.result?.image) {
          return NextResponse.json({
            success: true,
            provider: "cloudflare-workers-ai",
            optimizedPrompt: optimizedPromptText,
            imageUrl: `data:image/png;base64,${cfJson.result.image}`,
          });
        }
      }
    } catch {
      // Fall through to Pollinations.ai zero-cost endpoint
    }
  }

  // Direct zero-cost streaming payload via Pollinations API (100% Free, no keys, no limits)
  const freeImageUrl =
    width && height
      ? `https://image.pollinations.ai/p/${encodeURIComponent(optimizedPromptText)}?width=${width}&height=${height}&nologo=true`
      : pollinationsImageUrl(optimizedPromptText, aspect as RenderAspect);

  return NextResponse.json({
    success: true,
    provider: "pollinations.ai",
    optimizedPrompt: optimizedPromptText,
    imageUrl: freeImageUrl,
  });
}
