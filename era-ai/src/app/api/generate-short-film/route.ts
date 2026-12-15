import { NextResponse } from "next/server";
import { z } from "zod";
import { pollinationsImageUrl } from "@/lib/render/generate";
import { requirePlanFeature } from "@/lib/plan-access";
import type { CameraMove, RenderAspect, RenderCaption, RenderCue, RenderScene, RenderSpec, TransitionKind, VfxLook } from "../../../../sandbox/render/src/types";

export const runtime = "nodejs";

const requestSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  genre: z.enum(["sci-fi", "cyberpunk", "noir", "fantasy", "documentary", "drama", "action"]).optional().default("sci-fi"),
  aspect: z.enum(["16:9", "9:16", "1:1", "4:5"]).optional().default("16:9"),
  /** A library voice id (lib/voice/library.ts) or one of Era's older names. */
  voice: z.string().trim().toLowerCase().regex(/^[a-z]{2,20}$/).optional().default("orion"),
});

type ShotDirector = {
  title: string;
  role: string;
  start: number;
  end: number;
  camera: CameraMove;
  vfx: VfxLook;
  transition: TransitionKind;
  sfx: "whoosh" | "hit" | "pop";
  visualPrompt: string;
  captionText: string;
  narrationLine: string;
};

const GENRE_PROFILES: Record<string, { mood: string; color: { bg: string; fg: string; accent: string }; music: string }> = {
  "sci-fi": {
    mood: "volumetric bioluminescent space ambiance",
    color: { bg: "#040814", fg: "#E0F2FE", accent: "#00F0FF" },
    music: "cinematic ambient sci-fi synthesizer",
  },
  cyberpunk: {
    mood: "neon-lit rain-soaked dystopian metropolis",
    color: { bg: "#0A0518", fg: "#FDF4FF", accent: "#FF007A" },
    music: "heavy synthwave cyberpunk electronic",
  },
  noir: {
    mood: "high-contrast 35mm chiaroscuro shadows and venetian blinds",
    color: { bg: "#0D0D11", fg: "#F8FAFC", accent: "#F59E0B" },
    music: "slow dramatic jazz noir trumpet and upright bass",
  },
  fantasy: {
    mood: "ethereal mystical golden hour landscape with ancient ruins",
    color: { bg: "#0B130E", fg: "#ECFDF5", accent: "#10B981" },
    music: "epic orchestral strings and cinematic horns",
  },
  documentary: {
    mood: "organic naturalistic daylight cinematic 70mm photography",
    color: { bg: "#0F172A", fg: "#F8FAFC", accent: "#38BDF8" },
    music: "calm acoustic piano and ambient cello",
  },
  drama: {
    mood: "intimate emotional shallow depth of field cinema portrait",
    color: { bg: "#180F14", fg: "#FFF1F2", accent: "#F43F5E" },
    music: "melancholic solo piano and low string drones",
  },
  action: {
    mood: "high-speed explosive cinematic adrenaline with dynamic rim light",
    color: { bg: "#140A04", fg: "#FFFBEB", accent: "#EA580C" },
    music: "pounding cinematic trailer sub-bass percussion",
  },
};

function generateScreenplay(concept: string, genre: string, aspect: RenderAspect): ShotDirector[] {
  const profile = GENRE_PROFILES[genre] ?? GENRE_PROFILES["sci-fi"];
  const cleanConcept = concept.replace(/[#@*"]/g, "").trim();
  const framing = aspect === "16:9" ? "widescreen 2.39:1 scope" : "vertical cinema 9:16 format";

  return [
    {
      title: "Shot 1: The Threshold",
      role: "Wide Establishing & Volumetric Atmosphere",
      start: 0,
      end: 3.5,
      camera: "dolly_in",
      vfx: "anamorphic",
      transition: "film_burn",
      sfx: "whoosh",
      visualPrompt: `Masterpiece cinematic wide establishing shot of ${cleanConcept}, ${profile.mood}, ${framing}, shot on ARRI Alexa LF 65mm anamorphic lens, volumetric lighting, photorealistic 8k, hyperdetailed composition, atmospheric haze, movie still --no text, watermark, blur, cartoon`,
      captionText: `IN A WORLD UNBOUND: ${cleanConcept.slice(0, 32).toUpperCase()}`,
      narrationLine: `Every journey begins in silence, before the horizon fractures into light.`,
    },
    {
      title: "Shot 2: Rising Tension",
      role: "Medium Dynamic Tracking & Character Focus",
      start: 3.5,
      end: 7.0,
      camera: "parallax_3d",
      vfx: "chromatic",
      transition: "whip_pan",
      sfx: "pop",
      visualPrompt: `Cinematic medium tracking shot of ${cleanConcept}, dynamic subject movement, shallow depth of field, ${profile.mood}, optical anamorphic bokeh, intense gaze, award-winning cinematography --no text, watermark, blur, deformed`,
      captionText: `THE SHIFT COMMENCES: UNCOVERING THE HIDDEN TRUTH`,
      narrationLine: `Step beyond the boundary. What was buried is now waking.`,
    },
    {
      title: "Shot 3: The Climax",
      role: "Hero Dramatic Climax & Optical Flare",
      start: 7.0,
      end: 10.5,
      camera: "crash_zoom",
      vfx: "halation",
      transition: "zoom_punch",
      sfx: "hit",
      visualPrompt: `Dramatic hero close-up shot of ${cleanConcept}, extreme visual tension, Kodak 35mm film halation, radiant edge glow, cinematic masterpiece, hyperrealistic rendering, photorealistic 8k still --no text, watermark, blur`,
      captionText: `AT THE CRITICAL APEX: EVERYTHING CONVERGES`,
      narrationLine: `There is no turning back. Reality folds around the core.`,
    },
    {
      title: "Shot 4: Resonant Resolution",
      role: "Grand Resolution & Cinematic Vista",
      start: 10.5,
      end: 14.0,
      camera: "speed_ramp",
      vfx: "anamorphic",
      transition: "dissolve",
      sfx: "whoosh",
      visualPrompt: `Epic wide cinematic finale vista of ${cleanConcept}, monumental scale, majestic dusk golden hour glow, 70mm IMAX format, breathtaking photorealistic landscape, cinema still --no text, watermark, low quality`,
      captionText: `ERA AI STUDIOS: THE DAWN OF CINEMATIC VISION`,
      narrationLine: `And as the dust settles, a new era takes shape.`,
    },
  ];
}

/**
 * Photorealistic AI Cinematic Short Film Generator.
 * $0.00 runtime cost — zero subscriptions, zero paid APIs.
 */
export async function POST(req: Request) {
  // Plan gating (lib/plan-features.ts): ai_shots comes with a plan; checked before any work is done.
  const gated = await requirePlanFeature("ai_shots");
  if (gated) return gated;
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request. Provide a valid prompt." }, { status: 400 });
    }

    const { prompt, genre, aspect, voice } = parsed.data;
    const profile = GENRE_PROFILES[genre] ?? GENRE_PROFILES["sci-fi"];
    const shots = generateScreenplay(prompt, genre, aspect);

    const isWidescreen = aspect === "16:9";
    const width = isWidescreen ? 1920 : aspect === "1:1" ? 1080 : aspect === "4:5" ? 1080 : 1080;
    const height = isWidescreen ? 1080 : aspect === "1:1" ? 1080 : aspect === "4:5" ? 1350 : 1920;
    const fps = 30;
    const duration = 14;

    const fullNarrationScript = shots.map((s) => s.narrationLine).join(" ");

    // Build Remotion RenderSpec
    const scenes: RenderScene[] = shots.map((shot) => {
      const mediaUrl = pollinationsImageUrl(shot.visualPrompt, aspect);
      return {
        start: shot.start,
        end: shot.end,
        type: "graphic",
        fullFrame: true,
        transition: true,
        transitionType: shot.transition,
        cameraMove: shot.camera,
        vfx: shot.vfx,
        sfx: shot.sfx === "hit" ? "whoosh_hit" : "cinematic_risers",
        keywords: [shot.title.split(":")[1]?.trim() || shot.title],
        icons: ["star"],
        palette: profile.color,
        want: {
          kind: "photo",
          query: shot.visualPrompt,
        },
        media: {
          kind: "photo",
          url: mediaUrl,
          credit: "AI-Generated Cinematic Still (Zero-Cost Pollinations Engine)",
        },
        detail: `[primitive:standard] [camera:${shot.camera}] [vfx:${shot.vfx}] [transition:${shot.transition}] ${shot.title}: ${shot.visualPrompt}`,
      };
    });

    const captions: RenderCaption[] = shots.map((shot) => ({
      start: shot.start,
      end: shot.end,
      text: shot.captionText,
      style: "vu_glow",
      words: shot.captionText.split(" ").map((w, idx, arr) => ({
        text: w,
        start: shot.start + (idx / arr.length) * (shot.end - shot.start),
        end: shot.start + ((idx + 1) / arr.length) * (shot.end - shot.start),
      })),
    }));

    const sfxCues: RenderCue[] = shots.map((shot) => ({
      at: shot.start,
      sound: shot.sfx,
    }));

    const renderSpec: RenderSpec = {
      version: 1,
      title: `${prompt.slice(0, 40)} — Cinematic AI Short Film`,
      kind: "full_motion",
      aspect,
      width,
      height,
      fps,
      durationInFrames: duration * fps,
      duration,
      hasFootage: false,
      segments: [],
      captions,
      scenes,
      zooms: [
        { start: 0, end: 3.5, scale: 1.05 },
        { start: 3.5, end: 7.0, scale: 1.08 },
        { start: 7.0, end: 10.5, scale: 1.15 },
        { start: 10.5, end: 14.0, scale: 1.04 },
      ],
      sfx: sfxCues,
      music: {
        query: profile.music,
      },
      voiceover: {
        text: fullNarrationScript,
        voice,
      },
      safe: {
        top: 0.08,
        bottom: 0.12,
        left: 0.08,
        right: 0.08,
      },
      language: "en",
    };

    // the chat plan format (src/components/chat/plan-types.ts)
    const previewPlan = {
      title: `${prompt.slice(0, 48)} — Cinematic Short Film`,
      duration,
      clips: [{ in: 0, out: duration }],
      captions: shots.map((s) => ({
        start: s.start,
        end: s.end,
        text: s.captionText,
        template: "Vu Glow",
      })),
      overlays: shots.map((s) => ({
        start: s.start,
        end: s.end,
        type: "graphic",
        primitive: "standard",
        cameraMove: s.camera,
        vfx: s.vfx,
        transition: s.transition,
        sfx: s.sfx === "hit" ? "whoosh_hit" : "cinematic_risers",
        detail: `[camera:${s.camera}] [vfx:${s.vfx}] [transition:${s.transition}] '${s.title}' '${s.role}'`,
        media: {
          kind: "photo",
          query: s.visualPrompt,
          url: pollinationsImageUrl(s.visualPrompt, aspect),
        },
      })),
      music: profile.music,
      voiceover: {
        text: fullNarrationScript,
        voice,
      },
      notes: `Cinematic Short Film Arc compiled by Era AI Studio ($0.00 cost): 4-Shot Screenplay, 35mm optical VFX, Anamorphic lens flare, and Neural Audio Direction.`,
    };

    return NextResponse.json({
      ok: true,
      cost: 0,
      genre,
      aspect,
      shots,
      fullNarrationScript,
      renderSpec,
      plan: previewPlan,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compile cinematic short film." },
      { status: 500 },
    );
  }
}
