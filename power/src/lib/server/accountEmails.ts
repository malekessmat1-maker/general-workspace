import "server-only";
import { q, one } from "./db";
import { categoryLabel, getPackage } from "@/lib/catalog";
import { priceTrial } from "@/lib/trial";
import { isMailable, purchaseEmailAlreadySent, sendEmail } from "./email";
import { purchaseEmail, welcomeEmail, type InvoiceLine } from "./emailTemplates";

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://powerstudios.online").replace(/\/$/, "");

export interface InvoiceOrder {
  id: string;
  package_id: string;
  package_name: string;
  category: string;
  amount_egp: number;
  items: string | null;
  email: string | null;
  payment_status: string;
  payment_reference: string | null;
  payment_mode: string | null;
  invoice_number: string | null;
  onboarding_token: string | null;
  created_at: string;
  updated_at: string | null;
}

export function invoiceLines(o: InvoiceOrder): InvoiceLine[] {
  if (o.category === "trial" && o.items) {
    try {
      const t = priceTrial(JSON.parse(o.items) as { id: string; qty: number }[]);
      if (t.lines.length) return t.lines.map((l) => ({ name: l.item.name, detail: "Try POWER — single service", qty: l.qty, unit: l.item.price }));
    } catch {
      /* fall through */
    }
  }
  const pkg = getPackage(o.package_id);
  return [{ name: pkg ? `${categoryLabel(pkg.category)} ${pkg.name} package` : o.package_name, detail: pkg?.videoLabel, qty: 1, unit: Number(o.amount_egp) }];
}

/** Stable, human-friendly invoice number: INV-YYYYMMDD-XXXXXX (from the order id). */
export async function ensureInvoiceNumber(o: InvoiceOrder) {
  if (o.invoice_number) return o.invoice_number;
  const d = new Date(o.updated_at || o.created_at);
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const n = `INV-${ymd}-${o.id.replace(/^ord_/, "").slice(-6).toUpperCase()}`;
  await q(`update orders set invoice_number = coalesce(invoice_number, $2) where id = $1`, [o.id, n]);
  return (await one<{ invoice_number: string }>(`select invoice_number from orders where id = $1`, [o.id]))!.invoice_number;
}

export const invoiceUrl = (o: { id: string; onboarding_token: string | null }) => `${site()}/invoice/${o.id}?t=${o.onboarding_token ?? ""}`;

export async function sendWelcomeEmail(user: { id: string; email: string; name: string }) {
  if (!isMailable(user.email)) return;
  const m = welcomeEmail({ name: user.name, site: site() });
  await sendEmail({ ...m, to: user.email, kind: "welcome", userId: user.id });
}

/** Client code + welcome to BOOSTER + invoice, once per paid order. Never throws. */
export async function sendPurchaseEmail(orderId: string, portal: { code: string; projectId: string }) {
  try {
    const o = await one<InvoiceOrder & { user_email: string | null }>(
      `select o.*, u.email as user_email from orders o left join users u on u.id = o.user_id where o.id = $1`,
      [orderId],
    );
    if (!o || !["paid", "demo_paid"].includes(o.payment_status)) return;
    const to = isMailable(o.email) ? o.email : isMailable(o.user_email) ? o.user_email : null;
    if (!to || (await purchaseEmailAlreadySent(o.id))) return;
    const invoiceNumber = await ensureInvoiceNumber(o);
    const lines = invoiceLines(o);
    const pkg = getPackage(o.package_id);
    const m = purchaseEmail({
      site: site(),
      portalCode: portal.code,
      portalUrl: `${site()}/login`,
      planName: pkg ? `${categoryLabel(pkg.category)} ${pkg.name} package` : o.package_name.replace(/^Try POWER: /, "Try POWER order: "),
      invoiceNumber,
      invoiceUrl: invoiceUrl(o),
      orderId: o.id,
      paidAt: new Date(o.updated_at || o.created_at),
      billTo: to,
      lines,
      total: Number(o.amount_egp),
      paymentRef: o.payment_reference,
      paymentMethod: o.payment_status === "demo_paid" ? "Demo payment (test)" : "Card · Kashier",
    });
    await sendEmail({ ...m, to, kind: "purchase", orderId: o.id });
  } catch (e) {
    console.error("[email] purchase email failed", e);
  }
}
