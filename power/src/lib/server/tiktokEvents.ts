import "server-only";
import { createHash } from "node:crypto";
import { one } from "./db";
import { getSetting } from "./notify";
import { TIKTOK_PIXEL_ID } from "@/lib/tiktok";

/*
 * TikTok Events API (server side): a confirmed payment is reported straight from POWER's server, so TikTok
 * counts every sale even when the browser blocks the pixel. Same event_id as the welcome-page pixel event
 * (purchase_<orderId>) so TikTok de-duplicates. Token: TIKTOK_EVENTS_TOKEN or Admin setting tiktok_events_token.
 */
const sha256 = (s: string) => createHash("sha256").update(s.trim().toLowerCase()).digest("hex");

export async function tiktokToken() {
  return process.env.TIKTOK_EVENTS_TOKEN || (await getSetting("tiktok_events_token"));
}

/** Never throws. */
export async function sendTikTokPurchase(orderId: string) {
  try {
    const token = await tiktokToken();
    if (!token) return { sent: false, reason: "no token" };
    const o = await one<{ id: string; package_id: string; package_name: string; amount_egp: number; email: string | null; payment_status: string }>(
      `select id, package_id, package_name, amount_egp, email, payment_status from orders where id = $1`,
      [orderId],
    );
    if (!o || o.payment_status !== "paid") return { sent: false, reason: "not a real paid order" };
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://powerstudios.online").replace(/\/$/, "");
    const body = {
      event_source: "web",
      event_source_id: TIKTOK_PIXEL_ID,
      data: [
        {
          event: "CompletePayment",
          event_time: Math.floor(Date.now() / 1000),
          event_id: `purchase_${o.id}`,
          user: o.email ? { email: sha256(o.email) } : {},
          page: { url: `${site}/welcome/${o.id}` },
          properties: {
            value: Number(o.amount_egp),
            currency: "USD",
            content_type: "product",
            contents: [{ content_id: o.package_id, content_name: o.package_name, quantity: 1, price: Number(o.amount_egp) }],
          },
        },
      ],
    };
    const r = await fetch("https://business-api.tiktok.com/open_api/v1.3/event/track/", {
      method: "POST",
      headers: { "content-type": "application/json", "Access-Token": token },
      body: JSON.stringify(body),
    });
    const d = (await r.json().catch(() => ({}))) as { code?: number; message?: string };
    if (d.code !== 0) console.error("[tiktok] events api", r.status, d);
    return { sent: d.code === 0, reason: d.message };
  } catch (e) {
    console.error("[tiktok] events api failed", e);
    return { sent: false, reason: String(e) };
  }
}
