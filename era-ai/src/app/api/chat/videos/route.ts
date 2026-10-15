import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { startChatVideo, isUnlimitedAccount } from "@/lib/billing/chat";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";
import { startSchema } from "@/lib/video/start";

/**
 * Starts a chat video on the billing engine (plan credits, cost set aside first).
 * 402 out_of_credits means the chat must stop and say so; nothing was charged.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "chat-videos", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to create a video.", { code: "auth_required" });
  let body;
  try {
    body = startSchema.safeParse(await readJson(req, 16_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");
  try {
    const r = await startChatVideo({ id: user.id, email: user.email ?? null, unlimited: isUnlimitedAccount(await getAccount()) }, body.data);
    if (!r.ok) return jsonError(r.status, r.message, { code: r.code, ...(r.need !== undefined ? { unit: r.unit, need: r.need, have: r.have } : {}), ...(r.job ? { job: r.job } : {}) });
    return NextResponse.json({ ref: r.ref, job: r.job }, { status: 201 });
  } catch (err) {
    console.error("[chat/videos] start failed:", (err as Error).message);
    return jsonError(500, "We couldn't start your video. Please try again.");
  }
}
