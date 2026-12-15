import "server-only";
import { q, id } from "./db";

/*
 * Team notifications from BOOST. Every notification is stored (admin inbox) and
 * fanned out to whichever phone/chat channels are configured:
 *   TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID  → Telegram message (free)
 *   NTFY_TOPIC (+ NTFY_SERVER, NTFY_TOKEN)  → ntfy push notification (free app)
 *     — or the topic saved in Admin → Notifications → Phone alerts (app_settings.ntfy_topic)
 *   TEAM_NOTIFY_WEBHOOK_URL                 → Slack/Discord-compatible webhook
 */

export type NotifyKind = "upload" | "link" | "order" | "style_test" | "revision" | "support" | "pipeline" | "review" | "business" | "free_video";

/** A setting saved from the admin (app_settings), or null. */
export async function getSetting(key: string): Promise<string | null> {
  try {
    const r = await q<{ value: string }>(`select value from app_settings where key = $1`, [key]);
    return r[0]?.value || null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string | null) {
  if (value) await q(`insert into app_settings (key, value, updated_at) values ($1, $2, now()) on conflict (key) do update set value = excluded.value, updated_at = now()`, [key, value]);
  else await q(`delete from app_settings where key = $1`, [key]);
}

/** The ntfy topic phone alerts go to: the NTFY_TOPIC variable, else the one saved in the admin. */
export async function ntfyTopic(): Promise<string | null> {
  return process.env.NTFY_TOPIC || (await getSetting("ntfy_topic"));
}

/** Telegram bot + chat: the TELEGRAM_* variables, else the ones saved in Admin → Notifications → Phone alerts. */
export async function telegramConfig(): Promise<{ token: string; chatId: string } | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN || (await getSetting("telegram_token"));
  const chatId = process.env.TELEGRAM_CHAT_ID || (await getSetting("telegram_chat_id"));
  return token && chatId ? { token, chatId } : null;
}

export async function notifyChannels() {
  const c: string[] = [];
  if (await telegramConfig()) c.push("telegram");
  if (await ntfyTopic()) c.push("ntfy");
  if (process.env.TEAM_NOTIFY_WEBHOOK_URL) c.push("webhook");
  return c;
}

const TITLES: Partial<Record<NotifyKind, string>> = {
  order: "New order",
  upload: "New upload",
  link: "New link",
  revision: "Revision request",
  support: "New message",
  business: "Business request",
  style_test: "Style test done",
  free_video: "Free video application",
};

async function send(channel: string, text: string, url?: string, kind?: NotifyKind) {
  if (channel === "telegram") {
    const tg = (await telegramConfig())!;
    const head = `POWER · ${(kind && TITLES[kind]) || "BOOSTER"}`;
    const r = await fetch(`https://api.telegram.org/bot${tg.token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: tg.chatId, text: `${head}\n${text}${url ? `\n${url}` : ""}`, disable_web_page_preview: true }),
    });
    if (!r.ok) throw new Error(`Telegram HTTP ${r.status}`);
  } else if (channel === "ntfy") {
    const server = (process.env.NTFY_SERVER || "https://ntfy.sh").replace(/\/$/, "");
    const headers: Record<string, string> = { Title: `POWER - ${(kind && TITLES[kind]) || "BOOSTER"}`, Tags: "zap" };
    if (kind === "order" || kind === "revision" || kind === "support") headers.Priority = "high";
    if (url) headers.Click = url;
    if (process.env.NTFY_TOKEN) headers.Authorization = `Bearer ${process.env.NTFY_TOKEN}`;
    const r = await fetch(`${server}/${encodeURIComponent((await ntfyTopic())!)}`, { method: "POST", headers, body: text });
    if (!r.ok) throw new Error(`ntfy HTTP ${r.status}`);
  } else if (channel === "webhook") {
    const r = await fetch(process.env.TEAM_NOTIFY_WEBHOOK_URL!, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: url ? `${text}\n${url}` : text, content: url ? `${text}\n${url}` : text }),
    });
    if (!r.ok) throw new Error(`Webhook HTTP ${r.status}`);
  }
}

/** Never throws: a notification failure must not break an upload or a payment. */
export async function notify(text: string, opts: { kind: NotifyKind; projectId?: string | null; path?: string } = { kind: "pipeline" }) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const url = opts.path && base ? `${base}${opts.path}` : undefined;
  const delivered: string[] = [];
  const errors: string[] = [];
  for (const ch of await notifyChannels()) {
    try {
      await send(ch, text, url, opts.kind);
      delivered.push(ch);
    } catch (e) {
      console.error(`[notify] ${ch} failed`, e);
      errors.push(`${ch}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  console.info(`[BOOSTER notify] ${text}${delivered.length ? ` → ${delivered.join(", ")}` : " (no phone channel configured)"}`);
  try {
    await q(`insert into notifications (id, project_id, kind, message, delivered_to) values ($1,$2,$3,$4,$5)`, [
      id("ntf"),
      opts.projectId ?? null,
      opts.kind,
      text,
      delivered.join(",") || null,
    ]);
  } catch (e) {
    console.error("[notify] could not store notification", e);
  }
  return { delivered, errors };
}
