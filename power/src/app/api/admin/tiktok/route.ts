import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { setSetting } from "@/lib/server/notify";

/** Admin: save (or clear) the TikTok Events API access token. */
export const POST = handle(async (req: Request) => {
  await requireUser(["admin"]);
  const { token } = z.object({ token: z.string().trim().max(400) }).parse(await req.json());
  await setSetting("tiktok_events_token", token || null);
  return NextResponse.json({ ok: true, configured: Boolean(token) });
});
