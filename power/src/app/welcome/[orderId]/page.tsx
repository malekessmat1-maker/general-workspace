import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findOrderWithToken, isPaid } from "@/lib/server/orders";
import { provisionPaidOrder } from "@/lib/server/booster";
import { categoryLabel, formatPrice, getPackage } from "@/lib/catalog";
import { Logo } from "@/components/ui/Logo";
import { TikTokEvent } from "@/components/TikTokEvent";
import { ClaimPortal, PaymentPoller, RetryPayment } from "@/components/checkout/WelcomeClient";

export const metadata: Metadata = { title: "Welcome to POWER", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WelcomePage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ orderId }, { t }] = await Promise.all([params, searchParams]);
  const order = await findOrderWithToken(orderId, t);
  if (!order) notFound();
  const pkg = getPackage(order.package_id);
  const label = pkg ? `${categoryLabel(pkg.category)} ${pkg.name} · ${pkg.videoLabel}` : order.package_name;

  let body: React.ReactNode;
  if (isPaid(order)) {
    const p = await provisionPaidOrder(order.id);
    body = (
      <>
        <p className="eyebrow text-crimson">{order.payment_status === "demo_paid" ? "Demo payment confirmed (no charge)" : "Payment confirmed"}</p>
        <h1 className="display mt-3 text-[40px] sm:text-[52px]">
          Welcome to <span className="font-bold">POWER.</span>
        </h1>
        <p className="mt-3 text-[14.5px] text-stone">
          {label} · {formatPrice(order.amount_egp)}. Your BOOSTER portal is ready. First stop: a 2-minute style test.
        </p>
        {order.email && (
          <p className="mt-2 text-[13.5px] text-stone">
            We&apos;ve also emailed your client code and invoice to <span className="font-medium text-ink">{order.email}</span>.
          </p>
        )}
        <ClaimPortal orderId={order.id} token={t!} code={p.portalCode} />
        {order.payment_status === "paid" && (
          // Same event_id as the server-side Events API purchase, so TikTok counts it once.
          <TikTokEvent
            event="CompletePayment"
            eventId={`purchase_${order.id}`}
            props={{ value: Number(order.amount_egp), currency: "USD", content_type: "product", contents: [{ content_id: order.package_id, content_name: label, quantity: 1, price: Number(order.amount_egp) }] }}
          />
        )}
      </>
    );
  } else if (order.payment_status === "failed") {
    body = (
      <>
        <p className="eyebrow text-crimson">Payment failed</p>
        <h1 className="display mt-3 text-[38px]">The payment didn't go through</h1>
        <p className="mt-3 mb-6 text-[14px] text-stone">Nothing was charged. You can try again with the same or a different card.</p>
        <RetryPayment orderId={order.id} token={t!} />
      </>
    );
  } else {
    body = (
      <>
        <PaymentPoller />
        <h1 className="display mt-5 text-[34px]">Confirming your payment…</h1>
        <p className="mt-3 mb-6 text-[14px] text-stone">This usually takes a few seconds. Keep this page open — your portal code appears here automatically.</p>
        <RetryPayment orderId={order.id} token={t!} />
      </>
    );
  }

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-paper px-5 py-16">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-crimson/10 blur-[120px]" />
      <div className="relative w-full max-w-lg text-center">
        <Link href="/" className="mb-8 inline-flex" aria-label="POWER home">
          <Logo />
        </Link>
        <div className="rounded-[32px] bg-white p-7 card-shadow hairline sm:p-10">{body}</div>
      </div>
    </main>
  );
}
