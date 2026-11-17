import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { one } from "@/lib/server/db";
import { getUser, isStaff } from "@/lib/server/auth";
import { ensureInvoiceNumber, invoiceLines, type InvoiceOrder } from "@/lib/server/accountEmails";
import { formatPrice } from "@/lib/catalog";
import { LogoMark } from "@/components/ui/Logo";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };
export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Printable invoice: opened from the purchase email (token link) or from the client portal. */
export default async function InvoicePage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ t?: string }> }) {
  const { orderId } = await params;
  const { t } = await searchParams;
  const o = await one<InvoiceOrder & { user_id: string | null; user_email: string | null }>(
    `select o.*, u.email as user_email from orders o left join users u on u.id = o.user_id where o.id = $1`,
    [orderId],
  );
  if (!o || !["paid", "demo_paid"].includes(o.payment_status)) notFound();
  const user = await getUser();
  const allowed = (t && o.onboarding_token && same(t, o.onboarding_token)) || (user && (isStaff(user) || user.id === o.user_id));
  if (!allowed) notFound();

  const number = await ensureInvoiceNumber(o);
  const lines = invoiceLines(o);
  const date = new Date(o.updated_at || o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const billTo = o.email || (o.user_email && !o.user_email.endsWith(".invalid") ? o.user_email : "—");

  return (
    <main className="min-h-dvh bg-paper px-4 py-10 print:bg-white print:p-0">
      <div className="mx-auto max-w-[760px]">
        <div className="mb-4 flex justify-end print:hidden">
          <PrintButton />
        </div>
        <article className="rounded-[28px] bg-white p-8 hairline sm:p-12 print:rounded-none print:p-0 print:shadow-none">
          <header className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-center gap-3">
              <LogoMark className="h-10 w-10" />
              <div>
                <p className="text-[18px] font-semibold">POWER Studios</p>
                <p className="text-[12.5px] text-stone">contact@powerstudios.online · powerstudios.online</p>
              </div>
            </div>
            <div className="text-right">
              <p className="display text-[34px] leading-none">Invoice</p>
              <span className="mt-2 inline-block rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-semibold text-emerald-700">PAID</span>
            </div>
          </header>

          <dl className="mt-10 grid gap-x-10 gap-y-3 text-[13.5px] sm:grid-cols-2">
            {[
              ["Invoice number", number],
              ["Date", date],
              ["Billed to", billTo],
              ["Order", o.id],
              ["Payment", `${o.payment_status === "demo_paid" ? "Demo payment (test)" : "Card · Kashier"}${o.payment_reference ? ` · ref ${o.payment_reference}` : ""}`],
              ["Currency", "USD"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-stone">{k}</dt>
                <dd className="mt-0.5 break-all font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <table className="mt-10 w-full text-[14px]">
            <thead>
              <tr className="border-b-2 border-ink text-left font-mono text-[10.5px] uppercase tracking-[0.14em] text-stone">
                <th className="py-2 font-normal">Item</th>
                <th className="py-2 text-center font-normal">Qty</th>
                <th className="py-2 text-right font-normal">Unit</th>
                <th className="py-2 text-right font-normal">Amount</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.name} className="border-b border-line">
                  <td className="py-3.5">
                    <span className="font-medium">{l.name}</span>
                    {l.detail && <span className="block text-[12.5px] text-stone">{l.detail}</span>}
                  </td>
                  <td className="py-3.5 text-center">{l.qty}</td>
                  <td className="py-3.5 text-right">{formatPrice(l.unit)}</td>
                  <td className="py-3.5 text-right">{formatPrice(l.unit * l.qty)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="pt-5 text-[15px] font-semibold">
                  Total paid (USD)
                </td>
                <td className="pt-5 text-right text-[20px] font-semibold">{formatPrice(Number(o.amount_egp))}</td>
              </tr>
            </tfoot>
          </table>

          <p className="mt-12 text-[12px] leading-relaxed text-stone">
            Thank you for choosing POWER Studios. Questions about this invoice? Email contact@powerstudios.online and quote {number}.
          </p>
        </article>
      </div>
    </main>
  );
}
