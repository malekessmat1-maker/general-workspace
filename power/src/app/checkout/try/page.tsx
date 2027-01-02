import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { priceTrial } from "@/lib/trial";
import { CheckoutReview } from "@/components/checkout/CheckoutReview";
import { getUser } from "@/lib/server/auth";
import { isMailable } from "@/lib/server/email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

/** Try us out checkout: /checkout/try?items=short-video:2,motion-graphic:1 — priced from the server's list. */
export default async function TryCheckoutPage({ searchParams }: { searchParams: Promise<{ items?: string }> }) {
  const { items = "" } = await searchParams;
  const selection = items
    .split(",")
    .map((s) => s.split(":"))
    .map(([id, qty]) => ({ id: id ?? "", qty: Number(qty ?? 1) }));
  const { lines, total, fullTotal } = priceTrial(selection);
  if (!lines.length) redirect("/try");
  const user = await getUser();
  return (
    <CheckoutReview
      eyebrow="Try us out"
      title="Your order"
      subtitle="Single services, no package needed."
      lines={lines.map((l) => ({ name: l.item.name, qty: l.qty, detail: `${l.item.unit}`, amount: l.item.price * l.qty }))}
      total={total}
      fullTotal={fullTotal}
      includes={Array.from(new Set(lines.flatMap((l) => l.item.includes))).slice(0, 8)}
      note={lines.some((l) => l.item.video) ? "Videos count toward your BOOSTER portal, where you upload footage and follow every edit." : undefined}
      backHref="/try"
      backLabel="Change your selection"
      defaultEmail={user && isMailable(user.email) ? user.email : undefined}
      endpoint="/api/checkout/trial"
      payload={{ items: lines.map((l) => ({ id: l.item.id, qty: l.qty })) }}
    />
  );
}
