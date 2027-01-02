import { SaleBanner } from "@/components/SaleBanner";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { BusinessApply } from "@/components/business/BusinessApply";

export const metadata: Metadata = {
  title: "For businesses",
  description: "Launch videos, motion graphics, logos, websites, 3D product animation and social content for businesses. Pick what you need, see the price in USD, and check out with card or Apple Pay — or email POWER for a quote.",
  alternates: { canonical: "/business" },
};

export default function BusinessPage() {
  return (
    <main className="min-h-dvh bg-white px-4 pb-32 pt-8 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold" aria-label="POWER home">
            <LogoMark className="h-8 w-8" /> POWER
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-stone hover:text-ink">
            <ArrowLeft size={15} /> Back to POWER
          </Link>
        </div>

        <div className="mb-12 mt-16 max-w-3xl">
          <p className="eyebrow mb-5">For businesses</p>
          <h1 className="display text-[clamp(2.4rem,6vw,5.2rem)]">
            Pick it. <span className="font-bold">We&apos;ll build it.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-stone">
            Choose what your business needs — a launch video, motion graphics, a logo, a website and more. You&apos;ll see the price right away. Check out securely with card or Apple Pay, or email POWER for a tailored quote. All prices in US dollars (USD).
          </p>
          <SaleBanner className="mt-5" />
        </div>

        <BusinessApply />
      </div>
    </main>
  );
}
