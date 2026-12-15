import "server-only";
import { q, one } from "./db";
import { categoryLabel, getPackage } from "@/lib/catalog";
import { priceTrial } from "@/lib/trial";
import { priceBusinessCheckout } from "@/lib/business";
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

/** Full-price lines for an order, plus a discount line when the customer paid less (e.g. a Black Friday sale). */
export function invoiceLines(o: InvoiceOrder): InvoiceLine[] {
  const lines = fullPriceLines(o);
  const full = Math.round(lines.reduce((n, l) => n + l.unit * l.qty, 0) * 100) / 100;
  const paid = Number(o.amount_egp);
  if (full - paid > 0.004) {
    const pct = Math.round((1 - paid / full) * 100);
    lines.push({ name: `Discount${pct > 0 ? ` (${pct}% off)` : ""}`, detail: "Promotional price applied at checkout", qty: 1, unit: -Math.round((full - paid) * 100) / 100 });
  }
  return lines;
}

function fullPriceLines(o: InvoiceOrder): InvoiceLine[] {
  if (o.category === "trial" && o.items) {
    try {
      const t = priceTrial(JSON.parse(o.items) as { id: string; qty: number }[]);
      if (t.lines.length) return t.lines.map((l) => ({ name: l.item.name, detail: "Try POWER — single service", qty: l.qty, unit: l.item.price }));
    } catch {
      /* fall through */
    }
  }
  if (o.category === "business" && o.items) {
    try {
      const b = priceBusinessCheckout(JSON.parse(o.items) as { service: string; option: string }[]);
      if (b.lines.length) return b.lines.map((l) => ({ name: l.service.name, detail: `${l.option.label} — starting price`, qty: 1, unit: l.option.min }));
    } catch {
      /* fall through */
    }
  }
  const pkg = getPackage(o.package_id);
  const listed = pkg && pkg.price > 0 ? pkg.price : Number(o.amount_egp);
  // Orders from before a price change keep what they paid as the line price.
  const unit = listed >= Number(o.amount_egp) ? listed : Number(o.amount_egp);
  return [{ name: pkg ? `${categoryLabel(pkg.category)} ${pkg.name} package` : o.package_name, detail: pkg?.videoLabel, qty: 1, unit }];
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

/**
 * Safety check before a client code is emailed: the code must open THIS order's BOOSTER (through the real
 * code-login path), for the plan that was paid for, and no other portal. Returns a problem, or null when safe.
 */
export async function verifyOrderCode(orderId: string, code: string, projectId: string): Promise<string | null> {
  const order = await one<{ package_id: string; videos_included: number }>(`select package_id, videos_included from orders where id = $1`, [orderId]);
  if (!order) return "order not found";
  const project = await one<{ id: string; order_id: string; portal_code: string; videos_total: number }>(
    `select id, order_id, portal_code, videos_total from projects where id = $1`,
    [projectId],
  );
  if (!project) return "BOOSTER portal not found";
  if (project.order_id !== orderId) return "portal belongs to a different order";
  if (project.portal_code !== code) return "code on the portal differs from the code being sent";
  if (Number(project.videos_total) !== Number(order.videos_included)) return "portal video count doesn't match the plan paid for";
  const holders = await q<{ id: string }>(`select id from projects where portal_code = $1`, [code]);
  if (holders.length !== 1) return `code is attached to ${holders.length} portals`;
  const sheet = await one<{ code_plain: string | null; package_id: string | null; project_id: string | null }>(
    `select code_plain, package_id, project_id from client_codes where order_id = $1`,
    [orderId],
  );
  if (sheet) {
    if (sheet.code_plain && sheet.code_plain !== code) return "code sheet row for this order holds a different code";
    if (sheet.package_id !== order.package_id) return "code sheet plan doesn't match the plan paid for";
    if (sheet.project_id && sheet.project_id !== projectId) return "code sheet row points at a different portal";
  }
  // The exact path the client will use: type the code on /login.
  const { resolveClientCode } = await import("./booster");
  const login = await resolveClientCode(code);
  if (!login.ok) return `code does not log in (${login.error})`;
  if (login.projectId !== projectId) return "code logs into a different portal";
  return null;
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
      planName: pkg && (pkg.category === "long" || pkg.category === "short") ? `${categoryLabel(pkg.category)} ${pkg.name} package` : o.category === "business" ? "business services order" : o.package_name.replace(/^Try POWER: /, "Try POWER order: "),
      invoiceNumber,
      invoiceUrl: invoiceUrl(o),
      orderId: o.id,
      paidAt: new Date(o.updated_at || o.created_at),
      billTo: to,
      lines,
      total: Number(o.amount_egp),
      paymentRef: o.payment_reference,
      paymentMethod: o.payment_status === "demo_paid" ? "Demo payment (test)" : "Card · Kashier",
      revisions: pkg && pkg.tier !== "starter" ? "unlimited revisions on every video" : "up to 3 revisions per video",
    });
    const problem = await verifyOrderCode(o.id, portal.code, portal.projectId).catch((e) => `check failed: ${e instanceof Error ? e.message : e}`);
    await sendEmail({
      ...m,
      to,
      kind: "purchase",
      orderId: o.id,
      portalCode: portal.code,
      packageId: o.package_id,
      projectId: portal.projectId,
      keepText: true,
      blocked: problem ? `Held — code check failed: ${problem}` : null,
    });
    if (problem) {
      const { notify } = await import("./notify");
      await notify(`⚠️ Purchase email for order ${o.id} was NOT sent: the client code check failed (${problem}). Check Admin → Emails.`, { kind: "order", projectId: portal.projectId, path: "/admin/emails" });
    }
  } catch (e) {
    console.error("[email] purchase email failed", e);
  }
}
