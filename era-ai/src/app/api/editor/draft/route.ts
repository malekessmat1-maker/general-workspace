import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { manualSpecTooBig } from "@/lib/editor/manual-spec";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { isRowId, rowId } from "@/lib/ids";
import { getStorage } from "@/lib/storage";

/**
 * The editor's autosave: the timeline being edited, kept with the project (one draft per project, in the customer's
 * own storage folder) so it opens where they left it on any device. Nothing here renders or costs anything.
 */
const keyFor = (userId: string, project: string) => `results/${userId}/editor/${project}.json`;

export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const project = new URL(req.url).searchParams.get("project");
  if (!isRowId(project)) return jsonError(400, "Say which project.");
  const storage = getStorage();
  if (!storage) return NextResponse.json({ draft: null });
  try {
    const file = await storage.open(keyFor(account.id, project!));
    if (!file) return NextResponse.json({ draft: null }, { headers: { "Cache-Control": "private, no-store" } });
    const text = await new Response(file.stream).text();
    return NextResponse.json({ draft: JSON.parse(text) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ draft: null }, { headers: { "Cache-Control": "private, no-store" } });
  }
}

const body = z.object({
  project: rowId(),
  /** The plan the draft started from: a newer plan in the chat replaces an old draft. */
  baseJobId: rowId(),
  spec: z.record(z.string(), z.unknown()),
  savedAt: z.string().max(40),
});

export async function PUT(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "editor-draft", 60);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const storage = getStorage();
  if (!storage) return jsonError(503, "Saving isn't available right now.");
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req, 600_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid draft.");
  if (manualSpecTooBig(parsed.data.spec)) return jsonError(413, "This edit is too large to save.");
  await storage.putRecord(keyFor(account.id, parsed.data.project), parsed.data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const project = new URL(req.url).searchParams.get("project");
  if (!isRowId(project)) return jsonError(400, "Say which project.");
  await getStorage()?.remove([keyFor(account.id, project!)]).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
