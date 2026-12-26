import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { genesisFor } from "@/lib/genesis/manage";
import { bodyTooLarge, listEdits, parseStart, startEdit } from "@/lib/genesis/start";

export const runtime = "nodejs";
export const maxDuration = 300; // uploading up to 600 MB to Genesis can take a while

/**
 * The signed-in customer's Genesis edits.
 *   GET                                   their projects (id, state, version, instruction)
 *   POST multipart: files (1-10 videos), instruction (optional, up to 500 characters), aspect (9:16 | 16:9 | 1:1)
 *                                         uploads the videos, starts the edit, answers 201 {projectId}
 * Hidden (404) unless Genesis is on, or for admins in shadow mode (lib/genesis/manage.ts). Limits: lib/genesis/start.ts.
 */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const r = await listEdits(genesisFor(account));
  return NextResponse.json(r.body, { status: r.status });
}

export async function POST(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  // A multipart form can be posted cross-site without a CORS preflight, so refuse other origins outright.
  if (!sameOrigin(req)) return jsonError(403, "Not allowed.");
  const limited = limit(req, "genesis-start", 5, 60_000, account.id);
  if (limited) return limited;
  const client = genesisFor(account);
  if (!client) return jsonError(404, "Not found."); // before reading the body: no Genesis, no upload
  if (bodyTooLarge(req.headers.get("content-length"))) return jsonError(413, "These videos are too big together. Keep them under 600 MB in total.");
  const form = await req.formData().catch(() => null);
  if (!form) return jsonError(400, "Send the videos as a form upload.");
  const parsed = parseStart(form);
  if (!parsed.ok) return jsonError(parsed.status, parsed.error);
  const r = await startEdit(client, parsed.value);
  return NextResponse.json(r.body, { status: r.status });
}
