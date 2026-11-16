import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findOrderWithToken, isPaid } from "@/lib/server/orders";
import { demoPaymentsAllowed } from "@/lib/server/payments/demo";
import { kashierConfigured } from "@/lib/server/payments/kashier";
import { DemoPayClient } from "@/components/order/DemoPayClient";
import { formatPrice } from "@/lib/catalog";

export const metadata: Metadata = { title: "Payment sandbox", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function DemoPayPage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ orderId }, { t }] = await Promise.all([params, searchParams]);
  if (!demoPaymentsAllowed() || kashierConfigured()) notFound();
  const order = await findOrderWithToken(orderId, t);
  if (!order) notFound();
  return (
    <DemoPayClient
      orderId={order.id}
      token={t!}
      amount={formatPrice(order.amount_egp)}
      packageLabel={`${order.category === "long" ? "Long-form" : "Short-form"} ${order.package_name} · ${order.videos_included} videos`}
      alreadyPaid={isPaid(order)}
    />
  );
}
