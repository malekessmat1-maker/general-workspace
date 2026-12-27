import { NextResponse } from "next/server";
import { z } from "zod";
import { ACTIVE_DNA_RECORD, isDnaId, type ActiveDnaPointer } from "@/lib/dna-active-core";
import { activeDnaFor } from "@/lib/dna-active";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { readRecord, recordsAvailable, removeRecords, saveRecord } from "@/lib/storage/records";
import { currentUser } from "@/lib/supabase/server";

/**
 * The DNA profile Era uses for every edit on this account, until it's changed or turned off. Stored with the account
 * (records/<user>/prefs/active-dna.json), so the server applies it to each job: the browser's copy is only a cache.
 */
async function guard(req: Request, write: boolean) {
  if (write && !sameOrigin(req)) return { error: jsonError(403, "Cross-site request blocked.") };
  const limited = limit(req, "dna-active", write ? 30 : 60);
  if (limited) return { error: limited };
  const user = await currentUser();
  if (!user) return { error: jsonError(401, "Log in to use your DNA on every edit.") };
  if (!recordsAvailable()) return { error: jsonError(503, "Saving to your account isn’t connected in this environment yet.") };
  return { user };
}

export async function GET(req: Request) {
  const g = await guard(req, false);
  if ("error" in g) return g.error;
  const dna = await activeDnaFor(g.user.id);
  return NextResponse.json({ id: dna?.id ?? null, name: dna?.name ?? null });
}

export async function PUT(req: Request) {
  const g = await guard(req, true);
  if ("error" in g) return g.error;
  let body;
  try {
    body = z.object({ id: z.string().max(40) }).safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success || !isDnaId(body.data.id)) return jsonError(400, "Unknown profile.");
  // Only a profile saved to this account can be the active one (the server has to be able to read it).
  if (!(await readRecord(g.user.id, "dna", body.data.id))) return jsonError(404, "Save this DNA to your account first.");
  const ptr: ActiveDnaPointer = { id: body.data.id, setAt: new Date().toISOString() };
  try {
    await saveRecord(g.user.id, "prefs", ACTIVE_DNA_RECORD, ptr);
  } catch (err) {
    console.error("[dna/active] save failed:", (err as Error).message);
    return jsonError(500, "We couldn’t switch your DNA. Please try again.");
  }
  return NextResponse.json({ ok: true, id: ptr.id });
}

export async function DELETE(req: Request) {
  const g = await guard(req, true);
  if ("error" in g) return g.error;
  await removeRecords(g.user.id, "prefs", [ACTIVE_DNA_RECORD]);
  return NextResponse.json({ ok: true, id: null });
}
