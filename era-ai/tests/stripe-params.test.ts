import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeForm, offSessionChargeParams, savedCardFromSession } from "../src/lib/stripe-params.ts";

test("off-session charge sends a confirmed, tagged payment for the saved card", () => {
  const p = offSessionChargeParams({ customerId: "cus_1", paymentMethodId: "pm_1", amountCents: 4000, description: "Era AI — Scene", userId: "u1", productId: "scene", credits: 600 });
  assert.deepEqual(p, {
    amount: 4000,
    currency: "usd",
    customer: "cus_1",
    payment_method: "pm_1",
    off_session: true,
    confirm: true,
    description: "Era AI — Scene",
    "metadata[user_id]": "u1",
    "metadata[product_id]": "scene",
    "metadata[credits]": 600,
    "metadata[source]": "auto_refill",
  });
  assert.equal(encodeForm({ "metadata[a]": "x y", n: 1 }), "metadata%5Ba%5D=x%20y&n=1");
});

test("saved card is read from an expanded checkout session", () => {
  assert.deepEqual(savedCardFromSession({ customer: "cus_9", payment_intent: { payment_method: "pm_9" } }), { customerId: "cus_9", paymentMethodId: "pm_9" });
  assert.deepEqual(savedCardFromSession({ customer: null, payment_intent: { customer: "cus_8", payment_method: "pm_8" } }), { customerId: "cus_8", paymentMethodId: "pm_8" });
  assert.equal(savedCardFromSession({ customer: "cus_9", payment_intent: "pi_123" }), null);
  assert.equal(savedCardFromSession({ customer: "x", payment_intent: { payment_method: "pm_1" } }), null);
  assert.equal(savedCardFromSession(null), null);
});
