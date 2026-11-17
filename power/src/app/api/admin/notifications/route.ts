import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { getSetting, notify, notifyChannels, setSetting } from "@/lib/server/notify";

const Body = z.union([
  // Telegram: save the bot token from @BotFather (empty string turns Telegram alerts off).
  z.object({ telegramToken: z.string().trim().max(100) }),
  // Telegram: after messaging the bot, find that chat and send alerts there.
  z.object({ telegramConnect: z.literal(true) }),
  // ntfy topic (empty string clears it).
  z.object({ topic: z.string().trim().max(64) }),
  z.object({ test: z.literal(true) }),
]);

async function tg(token: string, method: string, body?: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: unknown; description?: string };
  if (!data.ok) throw new HttpError(400, `Telegram said: ${data.description || `HTTP ${r.status}`}`);
  return data.result;
}

/** Admin: set up phone alerts (Telegram bot or ntfy topic) and send a test alert. */
export const POST = handle(async (req: Request) => {
  await requireUser(["admin"]);
  const body = Body.parse(await req.json());

  if ("telegramToken" in body) {
    if (!body.telegramToken) {
      await setSetting("telegram_token", null);
      await setSetting("telegram_chat_id", null);
      return NextResponse.json({ ok: true });
    }
    if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(body.telegramToken)) throw new HttpError(400, "That doesn't look like a bot token — copy the whole token @BotFather sent (numbers:letters).");
    const me = (await tg(body.telegramToken, "getMe")) as { username: string };
    await setSetting("telegram_token", body.telegramToken);
    await setSetting("telegram_chat_id", null);
    await setSetting("telegram_bot", me.username);
    return NextResponse.json({ ok: true, bot: me.username });
  }

  if ("telegramConnect" in body) {
    const token = await getSetting("telegram_token");
    if (!token) throw new HttpError(400, "Save the bot token first.");
    const updates = (await tg(token, "getUpdates", { limit: 100 })) as { message?: { chat: { id: number } }; my_chat_member?: { chat: { id: number } } }[];
    const chat = [...updates].reverse().map((u) => u.message?.chat ?? u.my_chat_member?.chat).find(Boolean);
    if (!chat) throw new HttpError(400, "No message found yet — open your bot in Telegram, press Start (or send “hi”), then try again.");
    await setSetting("telegram_chat_id", String(chat.id));
    await tg(token, "sendMessage", { chat_id: chat.id, text: "✅ POWER phone alerts are connected. You'll get a message here for every new order, upload, revision request and client message." });
    return NextResponse.json({ ok: true });
  }

  if ("topic" in body) {
    if (body.topic && !/^[A-Za-z0-9_-]{6,64}$/.test(body.topic)) throw new HttpError(400, "Use 6–64 letters, numbers, - or _ (no spaces).");
    await setSetting("ntfy_topic", body.topic || null);
    return NextResponse.json({ ok: true, topic: body.topic || null });
  }

  if (!(await notifyChannels()).length) throw new HttpError(400, "Connect Telegram first.");
  const r = await notify("✅ Test alert: POWER phone alerts are working.", { kind: "pipeline", path: "/admin/notifications" });
  if (!r.delivered.length) throw new HttpError(502, `The alert could not be sent (${r.errors.join("; ") || "no channel"}).`);
  return NextResponse.json({ ok: true, delivered: r.delivered });
});
