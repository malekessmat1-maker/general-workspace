import "server-only";
import { timingSafeEqual } from "node:crypto";
import { one } from "./db";
import { HttpError } from "./http";

export interface OrderRow {
  id: string;
  user_id: string | null;
  package_id: string;
  package_name: string;
  category: "long" | "short";
  amount_usd: number;
  videos_included: number;
  name: string | null;
  email: string | null;
  brand: string | null;
  platform: string | null;
  content_type: string | null;
  has_footage: boolean | null;
  style_notes: string | null;
  reference_links: string | null;
  requirements: string | null;
  script_topic: string | null;
  script_audience: string | null;
  script_goals: string | null;
  payment_status: "pending" | "demo_paid" | "paid" | "failed" | "offline";
  payment_provider: string | null;
  payment_reference: string | null;
  payment_mode: string;
  agreement_status: "none" | "sent" | "demo_signed" | "signed" | "declined";
  agreement_provider: string | null;
  agreement_reference: string | null;
  agreement_signer_name: string | null;
  agreement_signed_at: string | null;
  agreement_document: string | null;
  onboarding_token: string | null;
  created_at: string;
  updated_at: string;
}

export const isPaid = (o: Pick<OrderRow, "payment_status">) => o.payment_status === "paid" || o.payment_status === "demo_paid" || o.payment_status === "offline";
export const isSigned = (o: Pick<OrderRow, "agreement_status">) => o.agreement_status === "signed" || o.agreement_status === "demo_signed";

export function tokenMatches(expected: string | null, given: string | null | undefined) {
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Loads an order only if the caller holds its unguessable onboarding token. */
export async function getOrderWithToken(id: string, token: string | null | undefined) {
  const order = await one<OrderRow>(`select * from orders where id = $1`, [id]);
  if (!order || !tokenMatches(order.onboarding_token, token)) throw new HttpError(404, "Order not found");
  return order;
}

export async function findOrderWithToken(id: string, token: string | null | undefined) {
  try {
    return await getOrderWithToken(id, token);
  } catch {
    return null;
  }
}

export const orderUrl = (origin: string, o: Pick<OrderRow, "id" | "onboarding_token">) =>
  `${origin}/welcome/${encodeURIComponent(o.id)}?t=${encodeURIComponent(o.onboarding_token ?? "")}`;

export function siteOrigin(reqOrigin: string) {
  return (process.env.NEXT_PUBLIC_SITE_URL || reqOrigin).replace(/\/$/, "");
}
