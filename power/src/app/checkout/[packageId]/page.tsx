import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categoryLabel, formatEgp, getPackage } from "@/lib/catalog";
import { CheckoutRedirect } from "@/components/checkout/CheckoutRedirect";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ params }: { params: Promise<{ packageId: string }> }) {
  const { packageId } = await params;
  const pkg = getPackage(packageId);
  if (!pkg) notFound();
  return <CheckoutRedirect packageId={pkg.id} label={`${categoryLabel(pkg.category)} ${pkg.name} · ${pkg.videoLabel}`} price={formatEgp(pkg.priceEgp)} />;
}
