import { NextResponse } from "next/server";
import { z } from "zod";
import { dnaSchema, type Dna } from "@/lib/dna";
import { ACTIVE_DNA_RECORD } from "@/lib/dna-active-core";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { listRecords, readRecord, recordsAvailable, removeRecords, saveRecord } from "@/lib/storage/records";
import { currentUser } from "@/lib/supabase/server";

/** Most DNA profiles one account keeps. */
const MAX_PROFILES = 24;
type Stored = { dna: Dna; savedAt: string };

async function guard(req: Request, write: boolean) {
  if (write && !sameOrigin(req)) return { error: jsonError(403, "Cross-site request blocked.") };
  const limited = limit(req, "dna", write ? 20 : 60);
  if (limited) return { error: limited };
  const user = await currentUser();
  if (!user) return { error: jsonError(401, "Log in to save DNA to your account.") };
  if (!recordsAvailable()) return { error: jsonError(503, "Saving to your account isn’t connected in this environment yet.") };
  return { user };
}

/** Your saved DNA profiles, newest first. */
export async function GET(req: Request) {
  const g = await guard(req, false);
  if ("error" in g) return g.error;
  const names = (await listRecords(g.user.id, "dna")).slice(0, MAX_PROFILES);
  const rows = await Promise.all(names.map((n) => readRecord<Stored>(g.user.id, "dna", n)));
  const profiles = rows
    .map((r) => (r && dnaSchema.safeParse(r.dna).success ? r : null))
    .filter((r): r is Stored => r !== null)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return NextResponse.json({ profiles });
}

/** Save (or update) a profile. */
export async function POST(req: Request) {
  const g = await guard(req, true);
  if ("error" in g) return g.error;
  let body;
  try {
    body = z.object({ dna: dnaSchema }).safeParse(await readJson(req, 64_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "That DNA profile isn’t valid.");
  const { dna } = body.data;
  const existing = await listRecords(g.user.id, "dna");
  if (!existing.includes(dna.id) && existing.length >= MAX_PROFILES) return jsonError(409, `You can keep up to ${MAX_PROFILES} DNA profiles. Delete one to save another.`);
  const stored: Stored = { dna, savedAt: new Date().toISOString() };
  try {
    await saveRecord(g.user.id, "dna", dna.id, stored);
  } catch (err) {
    console.error("[dna] save failed:", (err as Error).message);
    return jsonError(500, "We couldn’t save your DNA. Please try again.");
  }
  return NextResponse.json({ ok: true, savedAt: stored.savedAt });
}

export async function DELETE(req: Request) {
  const g = await guard(req, true);
  if ("error" in g) return g.error;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^dna_[a-z0-9]{6,24}$/.test(id)) return jsonError(400, "Unknown profile.");
  await removeRecords(g.user.id, "dna", [id]);
  // Deleting the profile Era uses for every edit turns it off too.
  const active = await readRecord<{ id?: string }>(g.user.id, "prefs", ACTIVE_DNA_RECORD);
  if (active?.id === id) await removeRecords(g.user.id, "prefs", [ACTIVE_DNA_RECORD]);
  return NextResponse.json({ ok: true });
}
