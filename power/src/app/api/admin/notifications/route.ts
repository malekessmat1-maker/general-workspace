import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { notify, ntfyTopic } from "@/lib/server/notify";

const Body = z.union([
  // Save (or clear, with an empty string) the ntfy topic phone alerts go to.
  z.object({ topic: z.string().trim().max(64) }),
  z.object({ test: z.literal(true) }),
]);

/** Admin: set up phone alerts (ntfy topic) and send a test alert. */
export const POST = handle(async (req: Request) => {
  await requireUser(["admin"]);
  const body = Body.parse(await req.json());
  if ("topic" in body) {
    if (body.topic && !/^[A-Za-z0-9_-]{6,64}$/.test(body.topic)) throw new HttpError(400, "Use 6–64 letters, numbers, - or _ (no spaces).");
    if (body.topic) {
      await q(`insert into app_settings (key, value, updated_at) values ('ntfy_topic', $1, now()) on conflict (key) do update set value = excluded.value, updated_at = now()`, [body.topic]);
    } else {
      await q(`delete from app_settings where key = 'ntfy_topic'`);
    }
    return NextResponse.json({ ok: true, topic: body.topic || null });
  }
  if (!(await ntfyTopic())) throw new HttpError(400, "Save a topic first.");
  const r = await notify("✅ Test alert: POWER phone alerts are working.", { kind: "pipeline", path: "/admin/notifications" });
  if (!r.delivered.includes("ntfy")) throw new HttpError(502, `The alert could not be sent (${r.errors.join("; ") || "no channel"}).`);
  return NextResponse.json({ ok: true });
});
