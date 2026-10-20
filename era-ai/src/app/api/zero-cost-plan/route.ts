import { NextResponse } from "next/server";

export const runtime = "nodejs";

function buildDeterministicZeroCostPlan(rawPrompt: string, brollAllowed: boolean) {
  const clean = rawPrompt
    .replace(/\n\n--- Era Bot Director Instructions ---[\s\S]*$/i, "")
    .replace(/\n\nFormat:\s*\S+$/i, "")
    .trim();
  const topic = clean.slice(0, 70) || "Era AI Studio Production";
  const words = topic
    .replace(/[^a-zA-Z0-9$%+ ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const hookWord = (words.slice(0, 3).join(" ") || "ERA AI STUDIO").toUpperCase();
  const midWord = (words.slice(3, 6).join(" ") || "10X VELOCITY").toUpperCase();

  return {
    title: `${topic.slice(0, 48)} — Zero-Cost Studio Edit`,
    duration: 9,
    clips: [{ in: 0, out: 9 }],
    captions: [
      { start: 0, end: 3.0, text: `${hookWord}: Built for high retention`, template: "Vu Blue" },
      { start: 3.0, end: 6.0, text: `Automated MotionVid graphics & 3D rigs`, template: "Clean Pop" },
      { start: 6.0, end: 9.0, text: `Zero-cost studio grade production`, template: "Vu Yellow" },
    ],
    overlays: [
      {
        start: 0,
        end: 3.0,
        type: "graphic",
        primitive: "terminal",
        cameraMove: "crash_zoom",
        vfx: "chromatic",
        transition: "glitch",
        sfx: "whoosh_hit",
        detail: `[primitive:terminal] [camera:crash_zoom] [vfx:chromatic] [transition:glitch] Claude Code live terminal '${hookWord}' 'VIVI AGENT' '$0.00 COST'`,
      },
      {
        start: 3.0,
        end: 6.0,
        type: "graphic",
        primitive: "chart",
        cameraMove: "parallax_3d",
        vfx: "anamorphic",
        transition: "zoom_punch",
        sfx: "ui_pops",
        detail: `[primitive:chart] [camera:parallax_3d] [vfx:anamorphic] [transition:zoom_punch] Animated KPI bar chart '${midWord}' 'MOTIONVID ENGINE' '+340% ROI'`,
        ...(brollAllowed ? { media: { kind: "photo" as const, query: topic.slice(0, 50) } } : {}),
      },
      {
        start: 6.0,
        end: 9.0,
        type: "graphic",
        primitive: "ui_card",
        cameraMove: "dolly_in",
        vfx: "halation",
        transition: "film_burn",
        sfx: "cinematic_risers",
        detail: `[primitive:ui_card] [camera:dolly_in] [vfx:halation] [transition:film_burn] 3D glass UI card 'HIGGSFIELD RIG' '35MM HALATION' 'ELEVENLABS FREE TTS'`,
      },
    ],
    music: "upbeat electronic",
    voiceover: {
      text: `${hookWord}, built for high retention. Automated MotionVid graphics and 3D camera rigs. Zero cost studio grade production.`,
      voice: "adam",
    },
    notes: "Compiled via Era AI Zero-Cost Engine ($0.00 runtime cost): Claude Code scene graph + MotionVid vector primitives + Higgsfield camera rigs & optical VFX + Free Neural TTS.",
  };
}

/**
 * 100% Zero-Cost Edit Plan Generator ($0.00 API cost, 0 credits deducted).
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      prompt?: string;
      brollAllowed?: boolean;
    };
    const prompt = (body.prompt ?? "").trim();
    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }
    const brollAllowed = Boolean(body.brollAllowed) && !/b-?roll:\s*no\b|no\s+b-?roll|motion\s+graphics/i.test(prompt);
    const plan = buildDeterministicZeroCostPlan(prompt, brollAllowed);
    return NextResponse.json({
      ok: true,
      cost: 0,
      plan,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not generate zero-cost plan" },
      { status: 500 },
    );
  }
}
