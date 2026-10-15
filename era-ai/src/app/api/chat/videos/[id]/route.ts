import { NextResponse } from "next/server";
import { chatOperation } from "@/lib/billing/chat";
import { jsonError, limit } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

/** One of the signed-in customer's chat videos (billing engine), refreshed while it's being made. */
export async function GET(req: Request, ctx: RouteContext<"/api/chat/videos/[id]">) {
  const limited = limit(req, "chat-video-status", 120);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError(404, "Not found.");
  const job = await chatOperation(user.id, id);
  if (!job) return jsonError(404, "Not found.");
  return NextResponse.json({ job }, { headers: { "Cache-Control": "private, no-store" } });
}
