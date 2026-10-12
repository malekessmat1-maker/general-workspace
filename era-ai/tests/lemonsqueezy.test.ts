import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { checkoutBody, checkoutUrl, paidInFull, parseOrderEvent, verifySignature } from "../src/lib/lemonsqueezy-core.ts";

const USER = "6f1c2a9e-1111-4222-8333-944455556666";

test("checkout body: our price, overlay, custom data, one variant", () => {
  const b = checkoutBody({ storeId: "123", variantId: "456", userId: USER, productId: "take", name: "Era AI — Take", description: "250 editing credits", priceCents: 2000, email: "a@b.c", redirectUrl: "https://era/s", expiresAt: "2026-10-13T00:00:00.000Z" });
  assert.equal(b.data.type, "checkouts");
  assert.equal(b.data.attributes.custom_price, 2000);
  assert.equal(b.data.attributes.checkout_options.embed, true);
  assert.deepEqual(b.data.attributes.checkout_data.custom, { user_id: USER, product_id: "take" });
  assert.deepEqual(b.data.attributes.product_options.enabled_variants, [456]);
  assert.equal(b.data.relationships.store.data.id, "123");
  assert.equal(b.data.relationships.variant.data.id, "456");
});

test("checkout url only from Lemon Squeezy", () => {
  assert.equal(checkoutUrl({ data: { attributes: { url: "https://era.lemonsqueezy.com/checkout/custom/abc?signature=x" } } }), "https://era.lemonsqueezy.com/checkout/custom/abc?signature=x");
  assert.equal(checkoutUrl({ data: { attributes: { url: "https://evil.example/x" } } }), null);
  assert.equal(checkoutUrl({ data: { attributes: { url: "https://lemonsqueezy.com.evil.example/x" } } }), null);
  assert.equal(checkoutUrl({}), null);
});

test("webhook signature: hex HMAC-SHA256 of the raw body", () => {
  const raw = JSON.stringify({ meta: { event_name: "order_created" } });
  const sig = createHmac("sha256", "whsec").update(raw).digest("hex");
  assert.equal(verifySignature(raw, sig, "whsec"), true);
  assert.equal(verifySignature(raw + " ", sig, "whsec"), false);
  assert.equal(verifySignature(raw, sig, "other"), false);
  assert.equal(verifySignature(raw, null, "whsec"), false);
});

const event = (attrs: Record<string, unknown>, custom: Record<string, unknown> = { user_id: USER, product_id: "take" }) => ({
  meta: { event_name: "order_created", test_mode: true, custom_data: custom },
  data: { type: "orders", id: "789", attributes: { status: "paid", currency: "USD", subtotal: 2000, discount_total: 0, total: 2280, total_usd: 2280, user_email: "b@x.com", first_order_item: { variant_id: 456, price: 2000 }, ...attrs } },
});

test("order event: parsed, and only full-price USD orders count", () => {
  const o = parseOrderEvent(event({}));
  assert.ok(o);
  assert.equal(o.orderId, "789");
  assert.equal(o.userId, USER);
  assert.equal(o.variantId, "456");
  assert.equal(o.testMode, true);
  assert.equal(paidInFull(o, 2000), true);
  assert.equal(paidInFull(o, 10000), false);
  assert.equal(paidInFull(parseOrderEvent(event({ discount_total: 500 }))!, 2000), false);
  assert.equal(paidInFull(parseOrderEvent(event({ currency: "EUR" }))!, 2000), false);
  // Tax-inclusive store: subtotal below the price, but the item price is ours.
  assert.equal(paidInFull(parseOrderEvent(event({ subtotal: 1700 }))!, 2000), true);
  assert.equal(parseOrderEvent(event({}, {})), null);
  assert.equal(parseOrderEvent({ meta: { event_name: "subscription_created" }, data: { type: "subscriptions", id: "1", attributes: {} } }), null);
});
