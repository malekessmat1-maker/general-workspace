import "server-only";
import { creditPacks, findProduct } from "@/content/pricing";
import { notifyOps } from "@/lib/notify";
import { serverRpc } from "@/lib/supabase/server";
import { checkoutBody, checkoutUrl, LS_API, paidInFull, type LsOrder } from "./lemonsqueezy-core";

/**
 * Lemon Squeezy checkout (merchant of record): cards, Apple Pay, Google Pay and PayPal in an
 * overlay on our own page — no redirect, no PayPal login. Server-side only.
 *   LEMONSQUEEZY_API_KEY         Settings → API → new key (secret; test-mode key for testing)
 *   LEMONSQUEEZY_STORE_ID        Settings → Stores → the store's ID number
 *   LEMONSQUEEZY_VARIANT_ID      the variant of the one "Era AI" product; each checkout sets our own price on it
 *   LEMONSQUEEZY_WEBHOOK_SECRET  Settings → Webhooks → signing secret (secret)
 */
const env = () => ({
  key: process.env.LEMONSQUEEZY_API_KEY ?? "",
  store: (process.env.LEMONSQUEEZY_STORE_ID ?? "").trim(),
  variant: (process.env.LEMONSQUEEZY_VARIANT_ID ?? "").trim(),
  webhook: process.env.LEMONSQUEEZY_WEBHOOK_SECRET ?? "",
});

export function lemonSqueezyConfigured(): boolean {
  const e = env();
  return Boolean(e.key && /^\d+$/.test(e.store) && /^\d+$/.test(e.variant) && e.webhook);
}

export const lemonSqueezyWebhookSecret = () => env().webhook;

/** Subscriptions need the API key, store and webhook secret (not the one-time product variant). */
export function lemonSqueezyApiConfigured(): boolean {
  const e = env();
  return Boolean(e.key && /^\d+$/.test(e.store) && e.webhook);
}

export const lemonSqueezyStoreId = () => env().store;

/** Server-side Lemon Squeezy API call (JSON:API). Never exposes the key. */
export async function lemonSqueezyApi(path: string, init: { method: "GET" | "POST" | "PATCH"; body?: unknown }) {
  return call(path, init);
}

async function call(path: string, init: { method: "GET" | "POST" | "PATCH"; body?: unknown }) {
  const res = await fetch(`${LS_API}${path}`, {
    method: init.method,
    headers: { Accept: "application/vnd.api+json", "Content-Type": "application/vnd.api+json", Authorization: `Bearer ${env().key}` },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  return { res, json: (await res.json().catch(() => ({}))) as unknown };
}

export async function createLemonSqueezyCheckout(p: { userId: string; email: string | null; productId: string; name: string; description: string; priceCents: number; origin: string }): Promise<string> {
  const e = env();
  const { res, json } = await call("/checkouts", {
    method: "POST",
    body: checkoutBody({
      storeId: e.store,
      variantId: e.variant,
      userId: p.userId,
      productId: p.productId,
      name: p.name,
      description: p.description,
      priceCents: p.priceCents,
      email: p.email,
      redirectUrl: `${p.origin}/checkout/success?provider=lemonsqueezy&product=${encodeURIComponent(p.productId)}`,
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
    }),
  });
  const url = checkoutUrl(json);
  if (!res.ok || !url) throw new Error(`Lemon Squeezy checkout failed (${res.status})`);
  return url;
}

/** Records a paid order once (keyed by Lemon Squeezy's order id) after checking product, variant and price. */
export async function recordLemonSqueezyOrder(o: LsOrder): Promise<{ ok: boolean; productName?: string }> {
  const product = findProduct(o.productId);
  if (o.status !== "paid") return { ok: false };
  const validUser = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(o.userId);
  if (!product || !validUser || o.variantId !== env().variant || !paidInFull(o, product.priceCents)) {
    await notifyOps("Lemon Squeezy order needs a look", `Order ${o.orderId} for user ${o.userId}: ${o.productId}, subtotal ${o.subtotal} ${o.currency}, variant ${o.variantId}. It doesn't match the price, so nothing was credited.`, `ls-${o.orderId}`);
    return { ok: false };
  }
  const pack = creditPacks.find((p) => p.id === product.id);
  await serverRpc("server_record_purchase", {
    p_session_id: `ls_${o.orderId}`,
    p_user_id: o.userId,
    p_product_id: product.id,
    p_credits: pack?.credits ?? 0,
    p_amount_total: Number.isFinite(o.totalUsd) ? o.totalUsd : product.priceCents,
    p_currency: "usd",
    p_email: o.email,
  });
  return { ok: true, productName: product.name };
}

/** Admin health check: are the keys set and accepted? Never returns secrets. */
export async function lemonSqueezyHealth(): Promise<{ configured: boolean; auth: boolean | null; testMode: boolean | null }> {
  if (!lemonSqueezyConfigured()) return { configured: false, auth: null, testMode: null };
  const { res, json } = await call("/users/me", { method: "GET" }).catch(() => ({ res: null, json: null }));
  const testMode = (json as { meta?: { test_mode?: boolean } } | null)?.meta?.test_mode;
  return { configured: true, auth: res ? res.ok : null, testMode: typeof testMode === "boolean" ? testMode : null };
}
