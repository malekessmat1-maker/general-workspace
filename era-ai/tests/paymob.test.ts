import { test } from "node:test";
import assert from "node:assert/strict";
import { chargeAmount, checkoutUrl, computeHmac, intentionBody, readReference, signReference, verifyCallback, verifyRedirect } from "../src/lib/paymob-core.ts";

const SECRET = "test-hmac-secret";
const USER = "6f1c2a9e-1111-4222-8333-944455556666";

const obj = {
  id: 192036465,
  pending: false,
  amount_cents: 200000,
  success: true,
  is_auth: false,
  is_capture: false,
  is_standalone_payment: true,
  is_voided: false,
  is_refunded: false,
  is_3d_secure: true,
  integration_id: 4097558,
  has_parent_transaction: false,
  order: { id: 217503754, merchant_order_id: signReference(USER, "take", "abc123", SECRET), shipping_data: { email: "buyer@example.com" } },
  created_at: "2024-06-13T11:33:44.592345",
  currency: "EGP",
  error_occured: false,
  owner: 302852,
  source_data: { type: "card", pan: "2346", sub_type: "MasterCard" },
};
const ordered = ["200000", "2024-06-13T11:33:44.592345", "EGP", "false", "false", "192036465", "4097558", "true", "false", "false", "false", "true", "false", "217503754", "302852", "false", "2346", "MasterCard", "card", "true"];

test("callback: HMAC over Paymob's documented fields, in order", () => {
  const hmac = computeHmac(ordered, SECRET);
  const t = verifyCallback({ type: "TRANSACTION", obj }, hmac, SECRET);
  assert.ok(t);
  assert.equal(t.orderId, "217503754");
  assert.equal(t.amount, 200000);
  assert.equal(t.success, true);
  assert.equal(t.email, "buyer@example.com");
  assert.deepEqual(readReference(t.reference, SECRET), { userId: USER, productId: "take" });
});

test("callback: tampered amount or wrong secret is rejected", () => {
  const hmac = computeHmac(ordered, SECRET);
  assert.equal(verifyCallback({ type: "TRANSACTION", obj: { ...obj, amount_cents: 100 } }, hmac, SECRET), null);
  assert.equal(verifyCallback({ type: "TRANSACTION", obj }, hmac, "other"), null);
  assert.equal(verifyCallback({ type: "TOKEN", obj }, hmac, SECRET), null);
  assert.equal(verifyCallback({ type: "TRANSACTION", obj }, null, SECRET), null);
});

test("redirect: same fields from the query string (id, order)", () => {
  const q = new URLSearchParams({
    amount_cents: "200000", created_at: "2024-06-13T11:33:44.592345", currency: "EGP", error_occured: "false", has_parent_transaction: "false",
    id: "192036465", integration_id: "4097558", is_3d_secure: "true", is_auth: "false", is_capture: "false", is_refunded: "false",
    is_standalone_payment: "true", is_voided: "false", order: "217503754", owner: "302852", pending: "false",
    "source_data.pan": "2346", "source_data.sub_type": "MasterCard", "source_data.type": "card", success: "true",
    merchant_order_id: obj.order.merchant_order_id,
  });
  q.set("hmac", computeHmac(ordered, SECRET));
  const t = verifyRedirect(q, SECRET);
  assert.ok(t);
  assert.equal(t.orderId, "217503754");
  q.set("amount_cents", "1");
  assert.equal(verifyRedirect(q, SECRET), null);
});

test("reference: forged or swapped product is rejected", () => {
  const ref = signReference(USER, "take", "n1", SECRET);
  assert.deepEqual(readReference(ref, SECRET), { userId: USER, productId: "take" });
  assert.equal(readReference(ref.replace(".take.", ".studio."), SECRET), null);
  assert.equal(readReference(ref, "other"), null);
  assert.equal(readReference("garbage", SECRET), null);
});

test("amounts, intention body and checkout link", () => {
  assert.equal(chargeAmount(2000, "USD", null), 2000);
  assert.equal(chargeAmount(2000, "EGP", 50), 100000);
  assert.equal(chargeAmount(2000, "EGP", null), null);
  const b = intentionBody({ amount: 100000, currency: "EGP", integrationIds: [111, 222], itemName: "Era AI — Take", itemDescription: "250 editing credits", reference: "r", email: "a@b.c", firstName: "", lastName: "", notificationUrl: "https://x/cb", redirectionUrl: "https://x/ret" });
  assert.equal(b.items[0].amount, b.amount);
  assert.deepEqual(b.payment_methods, [111, 222]);
  assert.equal(b.billing_data.first_name, "Era");
  assert.equal(checkoutUrl("egy_pk_test", "egy_csk_test"), "https://accept.paymob.com/unifiedcheckout/?publicKey=egy_pk_test&clientSecret=egy_csk_test");
});
