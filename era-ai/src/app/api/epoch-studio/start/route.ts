import { NextResponse } from "next/server";
import { startProduction, studioRequestAccess } from "@/lib/epoch-studio";

export const runtime = "nodejs";
export const maxDuration = 900;

const STYLES = new Set(["editorial_minimal", "bold_creator", "cinematic_doc"]);
const ASPECTS = new Set(["16:9", "9:16", "1:1"]);
const BRIEFS = new Set(["auto", "explainer", "story", "ad", "footage"]);

export async function POST(req: Request) {
  const access = await studioRequestAccess();
  if (access === "login") return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (access !== "ok") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Choose a video or audio file." }, { status: 400 });
  const pick = (k: string, ok: Set<string>, d: string) => {
    const v = String(form.get(k) ?? d);
    return ok.has(v) ? v : d;
  };
  try {
    const id = await startProduction(file, {
      style: pick("style", STYLES, "editorial_minimal"),
      aspect: pick("aspect", ASPECTS, "16:9"),
      brief: pick("brief", BRIEFS, "auto"),
    });
    return NextResponse.json({ id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
