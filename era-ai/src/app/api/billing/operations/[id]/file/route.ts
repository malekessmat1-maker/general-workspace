import { NextResponse } from "next/server";
import { jsonError, limit } from "@/lib/http";
import { openResult } from "@/lib/storage/results";
import { currentUser, serverRpc } from "@/lib/supabase/server";

type Op = { user_id: string; result: { key: string } | null; partial_result: { key: string } | null };

/**
 * Streams a saved result (or a verified partial video, with ?partial=1) to its
 * owner from Era's private storage. Nothing is shown that wasn't verified and saved.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/billing/operations/[id]/file">) {
  const limited = limit(req, "billing-file", 120);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.");
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError(404, "Not found.");
  const op = await serverRpc<Op | null>("server_billing_operation", { p_operation_id: id }).catch(() => null);
  if (!op || op.user_id !== user.id) return jsonError(404, "Not found.");
  const url = new URL(req.url);
  const partial = url.searchParams.get("partial") === "1";
  const key = partial ? op.partial_result?.key : op.result?.key;
  if (!key || !key.startsWith(`results/${user.id}/`)) return jsonError(404, partial ? "No partial video was saved for this job." : "This video isn't ready.");
  const stored = await openResult(key, req.headers.get("range"));
  if (stored === "unsatisfiable") return new NextResponse(null, { status: 416 });
  if (!stored) return jsonError(404, "File is no longer available.");
  const name = `era-ai_${id.slice(0, 8)}${partial ? "_partial" : ""}.mp4`;
  const headers: Record<string, string> = {
    "Content-Type": stored.contentType,
    "Content-Disposition": `${url.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename="${name}"`,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  if (stored.range) {
    headers["Content-Range"] = `bytes ${stored.range.start}-${stored.range.end}/${stored.size}`;
    headers["Content-Length"] = String(stored.range.end - stored.range.start + 1);
    return new NextResponse(stored.stream, { status: 206, headers });
  }
  headers["Content-Length"] = String(stored.size);
  return new NextResponse(stored.stream, { headers });
}
