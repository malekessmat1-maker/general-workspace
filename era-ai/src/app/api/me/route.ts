import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { EditorUnreachable, removeWithEditor } from "@/lib/genesis/account";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { listRecords, removeRecords } from "@/lib/storage/records";
import { removeAllStored, removeStored } from "@/lib/storage/results";
import { serverRpc } from "@/lib/supabase/server";
import { accountDeleted } from "@/lib/training/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120; // the editor stops a film that is being made and erases every recording first

export async function GET() {
  const account = await getAccount();
  return NextResponse.json({ account }, { headers: { "Cache-Control": "no-store" } });
}

const CONFIRM = "delete my account";

/**
 * Delete the signed-in account: chats, projects and their videos, sign-ins, name and email, everything Era's editor kept
 * to learn from, and everything the automatic editor holds (recordings, photos, clips, films, styles, names, voices).
 * Payment records stay (accounting law) without naming the customer. The body must be
 * `{ "confirm": "delete my account" }`. Refused while a plan is still running: cancel it first.
 */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "account-delete", 5);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let body: unknown;
  try {
    body = await readJson(req, 2_000);
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if ((body as { confirm?: unknown } | null)?.confirm !== CONFIRM) {
    return jsonError(400, `To delete your account, confirm with “${CONFIRM}”.`, { code: "confirm_required" });
  }
  let r: { ok: boolean; code?: string; keys?: string[] };
  try {
    ({ result: r } = await removeWithEditor(account.id, () => serverRpc<typeof r>("server_account_remove", { p_user_id: account.id })));
  } catch (err) {
    if (err instanceof EditorUnreachable) return jsonError(503, err.message, { code: "editor_unreachable" });
    console.error("[account] delete failed:", (err as Error).message);
    return jsonError(500, "We couldn't delete your account. Please try again.");
  }
  if (!r.ok && r.code === "subscription_active") {
    return jsonError(409, "Cancel your plan first (Settings → Billing); then you can delete your account.", { code: "subscription_active" });
  }
  if (!r.ok && r.code === "in_progress") return jsonError(409, "Something is still being made. Try again once it has finished.", { code: "in_progress" });
  if (!r.ok) return jsonError(404, "Account not found.");
  await removeStored(account.id, r.keys ?? []).catch(() => 0);
  if (!(await removeAllStored(account.id).catch(() => false))) console.error("[account] files still to delete for a removed account");
  for (const c of ["dna", "edits", "clips"] as const) {
    const names = await listRecords(account.id, c).catch(() => []);
    await removeRecords(account.id, c, names).catch(() => undefined);
  }
  const forgotten = await accountDeleted(account.id);
  if (!forgotten) console.error("[account] editor data still to delete for a removed account");
  return NextResponse.json({ ok: true });
}
