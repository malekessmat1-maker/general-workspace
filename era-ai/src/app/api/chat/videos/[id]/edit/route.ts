import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { editChatVideo, isUnlimitedAccount } from "@/lib/billing/chat";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";
import { checkReferences } from "@/lib/video/requests";
import { reviseSchema } from "@/lib/video/start";

/** A new version of a finished chat video (billing engine). 402 out_of_credits stops the chat; nothing was charged. */
export async function POST(req: Request, ctx: RouteContext<"/api/chat/videos/[id]/edit">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "chat-video-edit", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError(404, "Not found.");
  let body;
  try {
    body = reviseSchema.safeParse(await readJson(req, 16_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");
  const refs = await checkReferences(user.id, body.data.references);
  if (!refs.ok) return jsonError(refs.status, refs.message, { code: "invalid_reference" });
  try {
    const r = await editChatVideo({ id: user.id, unlimited: isUnlimitedAccount(await getAccount()) }, id, { clientRequestId: body.data.clientRequestId, prompt: body.data.prompt, references: refs.refs });
    if (!r.ok) return jsonError(r.status, r.message, { code: r.code, ...(r.need !== undefined ? { unit: r.unit, need: r.need, have: r.have } : {}), ...(r.job ? { job: r.job } : {}) });
    return NextResponse.json({ job: r.job }, { status: 201 });
  } catch (err) {
    console.error("[chat/videos] edit failed:", (err as Error).message);
    return jsonError(500, "We couldn't start the change. Please try again.");
  }
}
