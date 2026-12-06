import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

const MESSAGES: Record<string, string> = {
  payment_verification_failed: "We couldn't verify the payment response. If you were charged, contact POWER and we'll sort it out right away.",
  payments_unavailable: "Online payments aren't available right now. Please contact POWER.",
  order_not_found: "We couldn't find that order.",
};

export default async function CheckoutStatus({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5">
      <div className="w-full max-w-md rounded-[28px] bg-white p-8 text-center card-shadow hairline">
        <p className="eyebrow text-crimson">Checkout</p>
        <h1 className="display mt-3 text-[34px]">Payment not completed</h1>
        <p className="mt-3 text-[14px] text-stone">{MESSAGES[error ?? ""] ?? "The payment didn't go through."}</p>
        <Link href="/#pricing" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[14px] font-medium text-white">
          Back to pricing
        </Link>
      </div>
    </main>
  );
}
