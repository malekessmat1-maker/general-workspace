import "server-only";
import { creditPacks, findProduct } from "@/content/pricing";
import { notifyOps } from "@/lib/notify";
import { serverRpc } from "@/lib/supabase/server";
import { approvalUrl, orderBody, parseCompletedOrder, PAYPAL_HOSTS, walletOrderBody, type Capture } from "./paypal-core";

/**
 * PayPal Checkout (Orders v2), server-side only.
 *   PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET  from developer.paypal.com → Apps & Credentials
 *   PAYPAL_ENV                               "live" for real payments; anything else = sandbox
 *   PAYPAL_WEBHOOK_ID                        optional: enables the backup webhook
 */
export function paypalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

const host = () => (process.env.PAYPAL_ENV === "live" ? PAYPAL_HOSTS.live : PAYPAL_HOSTS.sandbox);

let token: { value: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.until > Date.now() + 60_000) return token.value;
  const basic = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(`${host()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!res.ok || !json.access_token) throw new Error(`PayPal auth failed (${res.status})`);
  token = { value: json.access_token, until: Date.now() + (json.expires_in ?? 300) * 1000 };
  return token.value;
}

async function call(path: string, init: { method: "GET" | "POST"; body?: unknown; requestId?: string }) {
  const res = await fetch(`${host()}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.requestId ? { "PayPal-Request-Id": init.requestId } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  return { res, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

export async function createPayPalOrder(p: { userId: string; productId: string; name: string; description: string; amountCents: number; origin: string; card?: boolean }): Promise<{ id: string; url: string }> {
  const { res, json } = await call("/v2/checkout/orders", {
    method: "POST",
    body: orderBody({ ...p, returnUrl: `${p.origin}/api/paypal/return`, cancelUrl: `${p.origin}/pricing?checkout=cancelled` }),
  });
  const url = approvalUrl(json);
  if (!res.ok || typeof json.id !== "string" || !url) throw new Error(`PayPal order failed (${res.status})`);
  return { id: json.id, url };
}

/** An order for Apple Pay / Google Pay, confirmed in the browser by the PayPal JS SDK. */
export async function createWalletOrder(p: { userId: string; productId: string; name: string; description: string; amountCents: number }): Promise<string> {
  const { res, json } = await call("/v2/checkout/orders", { method: "POST", body: walletOrderBody(p) });
  if (!res.ok || typeof json.id !== "string") throw new Error(`PayPal wallet order failed (${res.status})`);
  return json.id;
}

/** What the browser needs to load the PayPal JS SDK. The client ID is a public identifier, not a secret. */
export function paypalPublicConfig(): { clientId: string; env: "live" | "sandbox" } | null {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  if (!clientId || !paypalConfigured()) return null;
  return { clientId, env: process.env.PAYPAL_ENV === "live" ? "live" : "sandbox" };
}

/** Captures an approved order (idempotent) and returns the completed capture, or null. */
export async function capturePayPalOrder(orderId: string): Promise<Capture | null> {
  if (!/^[A-Z0-9]{8,40}$/.test(orderId)) return null;
  const { res, json } = await call(`/v2/checkout/orders/${orderId}/capture`, { method: "POST", body: {}, requestId: `capture-${orderId}` });
  if (res.ok) return parseCompletedOrder(json);
  // Already captured (e.g. by the webhook): read the order instead.
  const again = await call(`/v2/checkout/orders/${orderId}`, { method: "GET" });
  return again.res.ok ? parseCompletedOrder(again.json) : null;
}

/** Records a completed PayPal payment once. Checks the amount matches the product before crediting. */
export async function recordPayPalPurchase(c: Capture): Promise<{ ok: boolean; productName?: string }> {
  const product = findProduct(c.productId);
  if (!product || c.currency !== "usd" || c.amountCents !== product.priceCents) {
    await notifyOps("PayPal payment needs a look", `Order ${c.orderId} for user ${c.userId}: ${c.productId} paid ${c.amountCents} ${c.currency}, which doesn't match the price. Nothing was credited.`, c.orderId);
    return { ok: false };
  }
  const pack = creditPacks.find((p) => p.id === product.id);
  await serverRpc("server_record_purchase", {
    p_session_id: `paypal_${c.orderId}`,
    p_user_id: c.userId,
    p_product_id: product.id,
    p_credits: pack?.credits ?? 0,
    p_amount_total: c.amountCents,
    p_currency: "usd",
    p_email: c.email,
  });
  return { ok: true, productName: product.name };
}

/** Verifies a webhook with PayPal's verification API (needs PAYPAL_WEBHOOK_ID). */
export async function verifyPayPalWebhook(headers: Headers, event: unknown): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId || !paypalConfigured()) return false;
  const h = (k: string) => headers.get(k) ?? "";
  const { res, json } = await call("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: h("paypal-auth-algo"),
      cert_url: h("paypal-cert-url"),
      transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"),
      transmission_time: h("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    },
  });
  return res.ok && json.verification_status === "SUCCESS";
}

/** Can we sign in to PayPal with the configured keys? (Used by the admin health check.) */
export async function paypalHealth(): Promise<{ configured: boolean; mode: "live" | "sandbox"; auth: boolean; webhook: boolean }> {
  const mode = process.env.PAYPAL_ENV === "live" ? "live" : "sandbox";
  if (!paypalConfigured()) return { configured: false, mode, auth: false, webhook: false };
  const auth = await accessToken().then(() => true).catch(() => false);
  return { configured: true, mode, auth, webhook: Boolean(process.env.PAYPAL_WEBHOOK_ID) };
}
