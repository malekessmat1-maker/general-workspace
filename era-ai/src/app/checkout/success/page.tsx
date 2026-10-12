import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { findProduct } from "@/content/pricing";
import { site } from "@/content/site";
import { retrieveCheckoutSession } from "@/lib/stripe";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function CheckoutSuccess({ searchParams }: PageProps<"/checkout/success">) {
  const sp = await searchParams;
  const session_id = sp.session_id;
  if (sp.provider === "lemonsqueezy") return <LemonSqueezyResult productId={typeof sp.product === "string" ? sp.product : null} />;
  if (sp.provider === "paypal") return <PayPalResult status={String(sp.status ?? "")} productId={typeof sp.product === "string" ? sp.product : null} />;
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

function PayPalResult({ status, productId }: { status: string; productId: string | null }) {
  const product = productId ? findProduct(productId) : null;
  const paid = status === "paid";
  if (status === "failed") {
    return (
      <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
        <div className="max-w-2xl">
          <h1 className="t-h1">The payment didn’t go through.</h1>
          <p className="t-lead mt-6">Your card wasn’t charged. Please try again, use another card, or pay with PayPal. If you need help, write to {site.contactEmail}.</p>
          <div className="mt-10">
            <ButtonLink href="/pricing" size="lg" arrow>
              Back to pricing
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
      <div className="max-w-2xl">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <h1 className="t-h1 mt-6">{paid ? "Payment received." : "Thanks — we’re confirming your payment."}</h1>
        <p className="t-lead mt-6">
          {paid && product
            ? `${product.name} has been added to your account. PayPal has emailed your receipt.`
            : status === "review"
              ? `Your payment arrived but needs a quick check before it’s added. We’ll sort it out shortly — or write to ${site.contactEmail}.`
              : `If you completed the payment it will appear in your account within a few minutes. If anything looks wrong, write to ${site.contactEmail}.`}
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/chat" size="lg" arrow>
            Make a video
          </ButtonLink>
          <ButtonLink href="/settings?tab=billing" size="lg" variant="outline">
            See my credits
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}

/** Lemon Squeezy confirms the order to us by webhook, usually within seconds of this page loading. */
function LemonSqueezyResult({ productId }: { productId: string | null }) {
  const product = productId ? findProduct(productId) : null;
  return (
    <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
      <div className="max-w-2xl">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <h1 className="t-h1 mt-6">Payment received.</h1>
        <p className="t-lead mt-6">
          {product ? `${product.name} is being added to your account` : "Your purchase is being added to your account"} — it usually takes a few seconds. Your receipt is on its way by
          email. If anything looks wrong, write to {site.contactEmail}.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/chat" size="lg" arrow>
            Make a video
          </ButtonLink>
          <ButtonLink href="/settings?tab=billing" size="lg" variant="outline">
            See my credits
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
