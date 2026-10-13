import { NextResponse } from "next/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { editSource, savedEditBody, type SavedEdit } from "@/lib/saved-edit";
import { readRecord, recordsAvailable, removeRecords, saveRecord } from "@/lib/storage/records";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

const REF = /^ERA-[A-Z0-9]{6}$/;

/** Only the project's owner can save or read its timeline edits. */
async function guard(req: Request, ctx: RouteContext<"/api/projects/[ref]/edit">, write: boolean) {
  if (write && !sameOrigin(req)) return { error: jsonError(403, "Cross-site request blocked.") };
  const limited = limit(req, "project-edit", write ? 30 : 90);
  if (limited) return { error: limited };
  const user = await currentUser();
  if (!user) return { error: jsonError(401, "Log in first.") };
  if (!recordsAvailable()) return { error: jsonError(503, "Saving edits isn’t connected in this environment yet.") };
  const { ref } = await ctx.params;
  if (!REF.test(ref)) return { error: jsonError(404, "Project not found.") };
  const supabase = await supabaseServer();
  const { data } = await supabase.from("projects").select("ref").eq("ref", ref).eq("user_id", user.id).is("deleted_at", null).maybeSingle();
  if (!data) return { error: jsonError(404, "Project not found.") };
  return { user, ref };
}

const recordName = (ref: string, source: string) => `${ref}--${source}`;

export async function GET(req: Request, ctx: RouteContext<"/api/projects/[ref]/edit">) {
  const g = await guard(req, ctx, false);
  if ("error" in g) return g.error;
  const source = editSource.safeParse(new URL(req.url).searchParams.get("source"));
  if (!source.success) return jsonError(400, "Unknown video.");
  const saved = await readRecord<SavedEdit>(g.user.id, "edits", recordName(g.ref, source.data));
  return NextResponse.json({ saved });
}

/** “Save in projects”: keep this cut on the account so it opens the same way anywhere. */
export async function PUT(req: Request, ctx: RouteContext<"/api/projects/[ref]/edit">) {
  const g = await guard(req, ctx, true);
  if ("error" in g) return g.error;
  let body;
  try {
    body = savedEditBody.safeParse(await readJson(req, 120_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "That edit isn’t valid.");
  const saved: SavedEdit = { edit: body.data.edit, savedAt: new Date().toISOString() };
  try {
    await saveRecord(g.user.id, "edits", recordName(g.ref, body.data.source), saved);
  } catch (err) {
    console.error("[projects] save edit failed:", (err as Error).message);
    return jsonError(500, "We couldn’t save your edit. Please try again.");
  }
  return NextResponse.json({ ok: true, savedAt: saved.savedAt });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/projects/[ref]/edit">) {
  const g = await guard(req, ctx, true);
  if ("error" in g) return g.error;
  const source = editSource.safeParse(new URL(req.url).searchParams.get("source"));
  if (!source.success) return jsonError(400, "Unknown video.");
  await removeRecords(g.user.id, "edits", [recordName(g.ref, source.data)]);
  return NextResponse.json({ ok: true });
}
