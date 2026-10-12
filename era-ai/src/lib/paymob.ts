import "server-only";
import { randomBytes } from "node:crypto";
import { creditPacks, findProduct } from "@/content/pricing";
import { notifyOps } from "@/lib/notify";
import { serverRpc } from "@/lib/supabase/server";
import { chargeAmount, checkoutUrl, intentionBody, PAYMOB_BASE, readReference, signReference, type PaymobTxn } from "./paymob-core";

/**
 * Paymob card checkout (Egypt): debit/credit cards — and Apple Pay or wallets if enabled on the
 * Paymob account — on Paymob's hosted page. No PayPal account needed. Server-side only.
 *   PAYMOB_SECRET_KEY        Dashboard → Settings → Account info → Secret key   (secret)
 *   PAYMOB_PUBLIC_KEY        same page → Public key
 *   PAYMOB_HMAC_SECRET       same page → HMAC                                     (secret)
 *   PAYMOB_INTEGRATION_IDS   Developers → Payment integrations, comma-separated (e.g. card, Apple Pay)
 *   PAYMOB_CURRENCY          currency of those integrations: "EGP" (default) or "USD"
 *   PAYMOB_EGP_PER_USD       exchange rate used to charge in EGP, e.g. 50 (required unless USD)
 * Test and live keys use the same address; test keys take test cards only.
 */
const env = () => ({
  secret: process.env.PAYMOB_SECRET_KEY ?? "",
  publicKey: process.env.PAYMOB_PUBLIC_KEY ?? "",
  hmac: process.env.PAYMOB_HMAC_SECRET ?? "",
  ids: (process.env.PAYMOB_INTEGRATION_IDS ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0),
  currency: (process.env.PAYMOB_CURRENCY ?? "EGP").trim().toUpperCase(),
  rate: process.env.PAYMOB_EGP_PER_USD ? Number(process.env.PAYMOB_EGP_PER_USD) : null,
});

export function paymobConfigured(): boolean {
  const e = env();
  return Boolean(e.secret && e.publicKey && e.hmac && e.ids.length && chargeAmount(100, e.currency, e.rate) !== null);
}

/** What a product costs on Paymob, for display ("EGP 1,000.00"). */
export function paymobPrice(usdCents: number): { amount: number; currency: string } | null {
  const e = env();
  const amount = chargeAmount(usdCents, e.currency, e.rate);
  return amount === null ? null : { amount, currency: e.currency };
}

export async function createPaymobCheckout(p: { userId: string; email: string; name: string | null; productId: string; itemName: string; description: string; usdCents: number; origin: string }): Promise<string> {
  const e = env();
  const amount = chargeAmount(p.usdCents, e.currency, e.rate);
  if (amount === null) throw new Error("Paymob currency not configured");
  const [first, ...rest] = (p.name ?? "").trim().split(/\s+/);
  const res = await fetch(`${PAYMOB_BASE}/v1/intention/`, {
    method: "POST",
    headers: { Authorization: `Token ${e.secret}`, "Content-Type": "application/json" },
    body: JSON.stringify(
      intentionBody({
        amount,
        currency: e.currency,
        integrationIds: e.ids,
        itemName: p.itemName,
        itemDescription: p.description,
        reference: signReference(p.userId, p.productId, randomBytes(6).toString("hex"), e.hmac),
        email: p.email,
        firstName: first ?? "",
        lastName: rest.join(" "),
        notificationUrl: `${p.origin}/api/paymob/callback`,
        redirectionUrl: `${p.origin}/api/paymob/return`,
      }),
    ),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { client_secret?: string };
  if (!res.ok || !json.client_secret) throw new Error(`Paymob intention failed (${res.status})`);
  return checkoutUrl(e.publicKey, json.client_secret);
}

export const paymobHmacSecret = () => env().hmac;

/**
 * Records a successful Paymob payment once (keyed by Paymob's order id). The reference must carry
 * our signature, and the amount and currency must match the product's price.
 */
export async function recordPaymobPurchase(t: PaymobTxn): Promise<{ ok: boolean; productId?: string; productName?: string }> {
  if (!t.success || t.pending || t.refundedOrVoided || !t.orderId) return { ok: false };
  const ref = readReference(t.reference, env().hmac);
  const product = ref ? findProduct(ref.productId) : null;
  const expected = product ? paymobPrice(product.priceCents) : null;
  if (!ref || !product || !expected || t.currency.toUpperCase() !== expected.currency || t.amount !== expected.amount) {
    await notifyOps("Paymob payment needs a look", `Paymob order ${t.orderId} (transaction ${t.transactionId}) paid ${t.amount} ${t.currency} with reference "${t.reference}", which doesn't match a product price. Nothing was credited.`, `paymob-${t.orderId}`);
    return { ok: false };
  }
  const pack = creditPacks.find((p) => p.id === product.id);
  await serverRpc("server_record_purchase", {
    p_session_id: `paymob_${t.orderId}`,
    p_user_id: ref.userId,
    p_product_id: product.id,
    p_credits: pack?.credits ?? 0,
    p_amount_total: t.amount,
    p_currency: t.currency.toLowerCase(),
    p_email: t.email,
  });
  return { ok: true, productId: product.id, productName: product.name };
}

/** Admin health check: are the keys set and does Paymob accept the secret key? Never returns secrets. */
export async function paymobHealth(): Promise<{ configured: boolean; currency: string; integrations: number; auth: boolean | null }> {
  const e = env();
  if (!paymobConfigured()) return { configured: false, currency: e.currency, integrations: e.ids.length, auth: null };
  // An empty intention is rejected as invalid (400) with a good key, and as unauthorised (401/403) with a bad one.
  const res = await fetch(`${PAYMOB_BASE}/v1/intention/`, { method: "POST", headers: { Authorization: `Token ${e.secret}`, "Content-Type": "application/json" }, body: "{}", cache: "no-store" }).catch(() => null);
  return { configured: true, currency: e.currency, integrations: e.ids.length, auth: res ? res.status !== 401 && res.status !== 403 : null };
}
