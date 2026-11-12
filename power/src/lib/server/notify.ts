import "server-only";
import { q, id } from "./db";

/*
 * Team notifications from BOOST. Every notification is stored (admin inbox) and
 * fanned out to whichever phone/chat channels are configured:
 *   TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID  → Telegram message (free)
 *   NTFY_TOPIC (+ NTFY_SERVER, NTFY_TOKEN)  → ntfy push notification (free app)
 *   TEAM_NOTIFY_WEBHOOK_URL                 → Slack/Discord-compatible webhook
 */

export type NotifyKind = "upload" | "link" | "order" | "style_test" | "revision" | "support" | "pipeline" | "review" | "business";

export function notifyChannels() {
  const c: string[] = [];
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) c.push("telegram");
  if (process.env.NTFY_TOPIC) c.push("ntfy");
  if (process.env.TEAM_NOTIFY_WEBHOOK_URL) c.push("webhook");
  return c;
}

async function send(channel: string, text: string, url?: string) {
  if (channel === "telegram") {
    const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: url ? `${text}\n${url}` : text, disable_web_page_preview: true }),
    });
    if (!r.ok) throw new Error(`Telegram HTTP ${r.status}`);
  } else if (channel === "ntfy") {
    const server = (process.env.NTFY_SERVER || "https://ntfy.sh").replace(/\/$/, "");
    const headers: Record<string, string> = { Title: "BOOSTER", Tags: "zap" };
    if (url) headers.Click = url;
    if (process.env.NTFY_TOKEN) headers.Authorization = `Bearer ${process.env.NTFY_TOKEN}`;
    const r = await fetch(`${server}/${encodeURIComponent(process.env.NTFY_TOPIC!)}`, { method: "POST", headers, body: text });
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
  for (const ch of notifyChannels()) {
    try {
      await send(ch, text, url);
      delivered.push(ch);
    } catch (e) {
      console.error(`[notify] ${ch} failed`, e);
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
}
