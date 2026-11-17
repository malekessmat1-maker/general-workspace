import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categoryLabel, getPackage } from "@/lib/catalog";
import { CheckoutReview } from "@/components/checkout/CheckoutReview";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ params }: { params: Promise<{ packageId: string }> }) {
  const { packageId } = await params;
  const pkg = getPackage(packageId);
  if (!pkg || pkg.category === "trial") notFound();
  return (
    <CheckoutReview
      eyebrow={`${categoryLabel(pkg.category)} package`}
      title={pkg.name}
      subtitle={pkg.positioning}
      lines={[{ name: `${categoryLabel(pkg.category)} ${pkg.name}`, detail: pkg.videoLabel, amount: pkg.price }]}
      total={pkg.price}
      includes={pkg.includes}
      backHref="/#pricing"
      backLabel="Back to packages"
      endpoint="/api/checkout"
      payload={{ packageId: pkg.id }}
    />
  );
}
