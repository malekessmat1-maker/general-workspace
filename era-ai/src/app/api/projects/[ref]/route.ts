import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { listRecords, removeRecords } from "@/lib/storage/records";
import { removeStored } from "@/lib/storage/results";
import { currentUser, serverRpc } from "@/lib/supabase/server";
import { exportDeleted } from "@/lib/training/server";

const REF = /^ERA-[A-Z0-9]{6}$/;
const patchSchema = z
  .object({
    title: z.string().trim().min(1, "Give it a name.").max(140).optional(),
    prompt: z.string().trim().min(3, "Describe what you want in a few words.").max(4000).optional(),
  })
  .refine((v) => v.title !== undefined || v.prompt !== undefined, "Nothing to change.");

const messages: Record<string, [number, string]> = {
  not_found: [404, "Project not found."],
  invalid_title: [400, "Give it a name (up to 140 characters)."],
  invalid_prompt: [400, "Describe what you want in 3 to 4,000 characters."],
  not_editable: [409, "This project has already started. Open it and request changes instead."],
  in_progress: [409, "This video is still being made. You can delete it once it has finished."],
  with_team: [409, "Our team is working on this project. Contact us if you need to cancel it."],
};
const fail = (code: string) => {
  const [status, message] = messages[code] ?? [500, "Something went wrong."];
  return jsonError(status, message, { code });
};

async function guard(req: Request, ctx: RouteContext<"/api/projects/[ref]">) {
  if (!sameOrigin(req)) return { error: jsonError(403, "Cross-site request blocked.") };
  const limited = limit(req, "project-actions", 30);
  if (limited) return { error: limited };
  const user = await currentUser();
  if (!user) return { error: jsonError(401, "Log in first.") };
  const { ref } = await ctx.params;
  if (!REF.test(ref)) return { error: jsonError(404, "Project not found.") };
  return { user, ref };
}

/** Rename a project, or change the brief of one our team hasn't started. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/projects/[ref]">) {
  const g = await guard(req, ctx);
  if ("error" in g) return g.error;
  let body;
  try {
    body = patchSchema.safeParse(await readJson(req, 8_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");
  try {
    if (body.data.title !== undefined) {
      const r = await serverRpc<{ ok: boolean; code?: string }>("server_project_rename", { p_user_id: g.user.id, p_ref: g.ref, p_title: body.data.title });
      if (!r.ok) return fail(r.code ?? "");
    }
    if (body.data.prompt !== undefined) {
      const r = await serverRpc<{ ok: boolean; code?: string }>("server_project_update_prompt", { p_user_id: g.user.id, p_ref: g.ref, p_prompt: body.data.prompt });
      if (!r.ok) return fail(r.code ?? "");
    }
  } catch (err) {
    console.error("[projects] update failed:", (err as Error).message);
    return jsonError(500, "We couldn't save that. Please try again.");
  }
  return NextResponse.json({ ok: true });
}

/** Delete a finished project and its stored files. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/projects/[ref]">) {
  const g = await guard(req, ctx);
  if ("error" in g) return g.error;
  let r: { ok: boolean; code?: string; keys?: string[] };
  try {
    r = await serverRpc("server_project_remove", { p_user_id: g.user.id, p_ref: g.ref });
  } catch (err) {
    console.error("[projects] delete failed:", (err as Error).message);
    return jsonError(500, "We couldn't delete it. Please try again.");
  }
  if (!r.ok) return fail(r.code ?? "");
  await removeStored(g.user.id, r.keys ?? []);
  // Timeline edits saved on this project go with it.
  const edits = await listRecords(g.user.id, "edits", `${g.ref}--`).catch(() => []);
  await removeRecords(g.user.id, "edits", edits);
  // Whatever Era's editing engine kept of this project's edits goes too.
  exportDeleted(g.user.id, g.ref);
  return NextResponse.json({ ok: true });
}
