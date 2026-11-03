import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import { SONNET } from "@/lib/claude/models";
import { jsonError, limit, readJson } from "@/lib/http";
import { requirePlanFeature } from "@/lib/plan-access";
import { pollinationsImageUrl } from "@/lib/render/generate";
import type { RenderAspect } from "../../../../sandbox/render/src/types";

const bodySchema = z.object({
  videoIdea: z.string().trim().min(1).max(2000),
  aspect: z.enum(["9:16", "16:9", "4:5", "1:1"]).optional().default("9:16"),
  useClaude: z.boolean().optional().default(false),
});

type SceneManifestItem = {
  text: string;
  durationSeconds: number;
  imageGenerationPrompt: string;
  imageUrl?: string;
};

/**
 * Zero-Cost Programmatic Video Structuring Endpoint ($0.00 -> Remotion + Pollinations.ai).
 * Structures a 3-scene video breakdown for Remotion and attaches 100% free Pollinations AI images for each scene.
 */
export async function POST(req: Request) {
  const limited = limit(req, "generate-video-manifest", 15);
  if (limited) return limited;
  // Plan gating (lib/plan-features.ts): ai_shots comes with a plan; checked before any work is done.
  const gated = await requirePlanFeature("ai_shots");
  if (gated) return gated;

  let raw: unknown;
  try {
    raw = await readJson(req, 12_000);
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(400, "Provide a valid videoIdea.");
  }

  const { videoIdea, aspect, useClaude } = parsed.data;
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;

  let scenes: SceneManifestItem[] = [
    {
      text: videoIdea.slice(0, 80),
      durationSeconds: 4,
      imageGenerationPrompt: `Cinematic wide establishing frame for ${videoIdea}, dramatic lighting, no text`,
    },
    {
      text: "Key Insight & Breakdown",
      durationSeconds: 5,
      imageGenerationPrompt: `High-contrast editorial detail shot representing ${videoIdea}, shallow depth of field, no text`,
    },
    {
      text: "Take Action Today",
      durationSeconds: 4,
      imageGenerationPrompt: `Clean modern minimalist finale backdrop for ${videoIdea}, studio lighting, no text`,
    },
  ];

  if (useClaude && apiKey) {
    try {
      const anthropic = new Anthropic({ apiKey, timeout: 30_000 });
      const claudeResponse = await anthropic.messages.create({
        model: SONNET,
        max_tokens: 1000,
        messages: [
          {
            role: "user",
            content: `Create a 3-scene video script json layout for: "${videoIdea}". Respond ONLY with raw JSON containing an array of scenes with "text", "durationSeconds", and "imageGenerationPrompt" fields.`,
          },
        ],
      });
      const textBlock = claudeResponse.content.find((b) => b.type === "text");
      if (textBlock && textBlock.type === "text") {
        const cleaned = textBlock.text
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, "");
        const parsedJson = JSON.parse(cleaned);
        if (Array.isArray(parsedJson) && parsedJson.length > 0) {
          scenes = parsedJson.map((item: Record<string, unknown>) => ({
            text: String(item.text ?? ""),
            durationSeconds: Number(item.durationSeconds ?? 4),
            imageGenerationPrompt: String(item.imageGenerationPrompt ?? videoIdea),
          }));
        }
      }
    } catch {
      // Fallback to default 3-scene manifest if Claude key is not configured
    }
  }

  const manifest = scenes.map((scene) => ({
    ...scene,
    imageUrl: pollinationsImageUrl(scene.imageGenerationPrompt, aspect as RenderAspect),
  }));

  return NextResponse.json({
    success: true,
    engine: "remotion",
    imageProvider: "pollinations.ai",
    manifest,
  });
}
