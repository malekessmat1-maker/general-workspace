import type { Metadata } from "next";
import { OrderFlow } from "@/components/order/OrderFlow";
import { getPaymentProvider } from "@/lib/server/payments";

export const metadata: Metadata = { title: "Start your order", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ package?: string; error?: string }> }) {
  const sp = await searchParams;
  return <OrderFlow initialPackageId={sp.package ?? null} paymentMode={getPaymentProvider().mode} errorCode={sp.error} />;
}
