import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categoryLabel, getPackage } from "@/lib/catalog";
import { CheckoutReview } from "@/components/checkout/CheckoutReview";
import { getUser } from "@/lib/server/auth";
import { isMailable } from "@/lib/server/email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ params }: { params: Promise<{ packageId: string }> }) {
  const { packageId } = await params;
  const pkg = getPackage(packageId);
  if (!pkg || pkg.category === "trial") notFound();
  const user = await getUser();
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
      defaultEmail={user && isMailable(user.email) ? user.email : undefined}
      endpoint="/api/checkout"
      payload={{ packageId: pkg.id }}
    />
  );
}
