import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { findProduct } from "@/content/pricing";
import { site } from "@/content/site";
import { retrieveCheckoutSession } from "@/lib/stripe";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function CheckoutSuccess({ searchParams }: PageProps<"/checkout/success">) {
  const { session_id } = await searchParams;
  const session = typeof session_id === "string" ? await retrieveCheckoutSession(session_id) : null;
  const product = session?.productId ? findProduct(session.productId) : null;

  return (
    <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
      <div className="max-w-2xl">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <h1 className="t-h1 mt-6">{session?.paid ? "Payment received." : "Thanks — we’re confirming your payment."}</h1>
        <p className="t-lead mt-6">
          {session?.paid && product
            ? `${product.name} is recorded against ${session.email ?? "the email you paid with"}. Use the same email when you upload footage, and Stripe has sent your receipt.`
            : `Stripe emails a receipt as soon as the payment completes. If anything looks wrong, write to ${site.contactEmail}.`}
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/upload" size="lg" arrow>
            Upload footage
          </ButtonLink>
          <ButtonLink href="/style-lab" size="lg" variant="outline">
            Set your style
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
