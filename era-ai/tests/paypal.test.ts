import { test } from "node:test";
import assert from "node:assert/strict";
import { approvalUrl, orderBody, parseCompletedOrder, toAmount, walletOrderBody } from "../src/lib/paypal-core.ts";

test("order body: one digital item, the right amount, ids we can trust on return", () => {
  const b = orderBody({ userId: "u1", productId: "scene", name: "Scene — 600 credits", description: "600 editing credits", amountCents: 4000, returnUrl: "https://era/r", cancelUrl: "https://era/c" });
  assert.equal(b.intent, "CAPTURE");
  assert.equal(b.purchase_units[0].custom_id, "u1|scene");
  assert.equal(b.purchase_units[0].amount.value, "40.00");
  assert.equal(b.purchase_units[0].items[0].category, "DIGITAL_GOODS");
  assert.equal(b.payment_source.paypal.experience_context.shipping_preference, "NO_SHIPPING");
  assert.equal(b.payment_source.paypal.experience_context.landing_page, "NO_PREFERENCE");
  const card = orderBody({ userId: "u1", productId: "scene", name: "n", description: "d", amountCents: 4000, returnUrl: "r", cancelUrl: "c", card: true });
  assert.equal(card.payment_source.paypal.experience_context.landing_page, "GUEST_CHECKOUT");
  assert.equal(toAmount(499), "4.99");
});

test("wallet order: same item, no payment source (Apple Pay / Google Pay add it in the browser)", () => {
  const b = walletOrderBody({ userId: "u1", productId: "api_access", name: "Era AI — API access", description: "d", amountCents: 4900 });
  assert.equal(b.intent, "CAPTURE");
  assert.equal(b.purchase_units[0].custom_id, "u1|api_access");
  assert.equal(b.purchase_units[0].amount.value, "49.00");
  assert.equal("payment_source" in b, false);
});

test("approval link only from PayPal", () => {
  assert.equal(approvalUrl({ links: [{ rel: "self", href: "https://api" }, { rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow?token=1" }] }), "https://www.sandbox.paypal.com/checkoutnow?token=1");
  assert.equal(approvalUrl({ links: [{ rel: "payer-action", href: "https://evil.example/x" }] }), null);
  assert.equal(approvalUrl({}), null);
});

test("completed capture is parsed; anything else is ignored", () => {
  const order = {
    id: "ORDER1",
    status: "COMPLETED",
    payer: { email_address: "buyer@example.com" },
    purchase_units: [{ payments: { captures: [{ id: "CAP1", status: "COMPLETED", custom_id: "u1|sequence", amount: { value: "100.00", currency_code: "USD" } }] } }],
  };
  assert.deepEqual(parseCompletedOrder(order), { orderId: "ORDER1", captureId: "CAP1", userId: "u1", productId: "sequence", amountCents: 10000, currency: "usd", email: "buyer@example.com" });
  assert.equal(parseCompletedOrder({ ...order, status: "APPROVED" }), null);
  assert.equal(parseCompletedOrder({ ...order, purchase_units: [{ payments: { captures: [{ id: "C", status: "PENDING", custom_id: "u1|scene", amount: { value: "1" } }] } }] }), null);
  assert.equal(parseCompletedOrder(null), null);
});
