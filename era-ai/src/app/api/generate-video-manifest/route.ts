import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson } from "@/lib/http";
import { requirePlanFeature } from "@/lib/plan-access";
import { mediaImagePath } from "@/lib/media/urls";
import type { RenderAspect } from "../../../../sandbox/render/src/types";

const bodySchema = z.object({
  videoIdea: z.string().trim().min(1).max(2000),
  aspect: z.enum(["9:16", "16:9", "4:5", "1:1"]).optional().default("9:16"),
  useClaude: z.boolean().optional(), // older callers send it; it does nothing
});

type SceneManifestItem = {
  text: string;
  durationSeconds: number;
  imageGenerationPrompt: string;
  imageUrl?: string;
};

/**
 * A 3-scene video breakdown with an AI image for each scene. Images are served through Era's own media proxy
 * (/api/media/image): the response never names a vendor, engine or model (EPOCH-9 P0-6).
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

  const { videoIdea, aspect } = parsed.data;

  const scenes: SceneManifestItem[] = [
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

  const manifest = scenes.map((scene) => ({
    ...scene,
    imageUrl: mediaImagePath(scene.imageGenerationPrompt, aspect as RenderAspect),
  }));

  return NextResponse.json({
    success: true,
    manifest,
  });
}
