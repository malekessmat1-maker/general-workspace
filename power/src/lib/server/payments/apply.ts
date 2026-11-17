import "server-only";
import { q } from "../db";
import { provisionPaidOrder } from "../booster";
import type { VerifiedPayment } from "./types";

/** Applies a provider-verified result. A paid (or refunded) order is never changed by a late/duplicate event. */
export async function applyVerifiedPayment(v: VerifiedPayment, provider: string) {
  if (v.status === "pending") return;
  await q(
    `update orders set payment_status = $2, payment_provider = $3, payment_reference = coalesce($4, payment_reference), updated_at = now(),
         paid_at = case when $2 = 'paid' then coalesce(paid_at, now()) else paid_at end
     where id = $1 and payment_status not in ('paid', 'refunded')`,
    [v.orderId, v.status, provider, v.reference],
  );
  // Payment confirmed → create the client's portal code and BOOSTER workspace straight away,
  // even if the customer never returns from the payment page.
  if (v.status !== "paid") return;
  // A refunded order stays refunded: a late or repeated "paid" event is acknowledged and ignored.
  const now = await q<{ payment_status: string }>(`select payment_status from orders where id = $1`, [v.orderId]);
  if (now[0]?.payment_status !== "paid") return;
  await provisionPaidOrder(v.orderId);
}
