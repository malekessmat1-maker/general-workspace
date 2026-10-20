import { NextResponse } from "next/server";
import { z } from "zod";
import { newDnaId, parseDna } from "@/lib/dna";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { recordsAvailable, saveRecord } from "@/lib/storage/records";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const throttle = limit(req, "community-use", 20);
  if (throttle) return throttle;
  const user = await currentUser();
  if (!user) return jsonError(401, "Sign in to use a DNA template.");
  if (!recordsAvailable()) return jsonError(503, "DNA storage isn't connected.");
  const body = z.object({ templateId: z.uuid() }).safeParse(await readJson(req, 1024).catch(() => null));
  if (!body.success) return jsonError(400, "Invalid template.");
  const db = await supabaseServer();
  // DNA RLS only permits owner, free published templates, or completed buyers.
  const { data, error } = await db.from("community_template_dna").select("dna").eq("template_id", body.data.templateId).maybeSingle();
  if (error || !data) return jsonError(403, "This template must be purchased before it can be used.");
  const dna = parseDna(data.dna);
  if (!dna) return jsonError(409, "This DNA profile is invalid.");
  const installed = { ...dna, id: newDnaId(), createdAt: new Date().toISOString() };
  try {
    await saveRecord(user.id, "dna", installed.id, { dna: installed, savedAt: new Date().toISOString() });
  } catch { return jsonError(503, "Could not add this DNA to your library."); }
  return NextResponse.json({ ok: true, dnaId: installed.id });
}
