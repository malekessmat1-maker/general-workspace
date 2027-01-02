import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { parseBusinessItems, priceBusinessCheckout } from "@/lib/business";
import { CheckoutReview } from "@/components/checkout/CheckoutReview";
import { getUser } from "@/lib/server/auth";
import { isMailable } from "@/lib/server/email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business checkout", robots: { index: false } };

/** For businesses checkout: /checkout/business?items=launch-video:60s,website:landing — priced from the server's list. */
export default async function BusinessCheckoutPage({ searchParams }: { searchParams: Promise<{ items?: string }> }) {
  const { items = "" } = await searchParams;
  const { lines, total, fullTotal } = priceBusinessCheckout(parseBusinessItems(items));
  if (!lines.length) redirect("/business");
  const user = await getUser();
  return (
    <CheckoutReview
      eyebrow="For businesses"
      title="Your order"
      subtitle="Creative services for your business, produced by the POWER studio."
      lines={lines.map((l) => ({ name: l.service.name, detail: `${l.option.label}${l.option.note ? ` · ${l.option.note}` : ""}`, amount: l.option.min }))}
      total={total}
      fullTotal={fullTotal}
      includes={Array.from(new Set(lines.flatMap((l) => l.service.includes))).slice(0, 8)}
      note="Each service is billed at its starting price. After payment, the POWER team emails you within one working day to confirm your brief — if your project needs more than the starting scope, we quote the difference before doing any extra work."
      backHref="/business"
      backLabel="Change your services"
      defaultEmail={user && isMailable(user.email) ? user.email : undefined}
      endpoint="/api/checkout/business"
      payload={{ picks: lines.map((l) => ({ service: l.service.id, option: l.option.id })) }}
    />
  );
}
