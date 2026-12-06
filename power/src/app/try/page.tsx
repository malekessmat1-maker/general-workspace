import { SaleBanner } from "@/components/SaleBanner";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { TryPicker } from "@/components/try/TryPicker";

export const metadata: Metadata = {
  title: "Try us out",
  description: "Try POWER Studios with a single long-form or short-form video, a motion graphic, a 3D animation or a content strategy call.",
  alternates: { canonical: "/try" },
};

export default function TryPage() {
  return (
    <main className="min-h-dvh bg-white px-4 pb-40 pt-8 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold" aria-label="POWER home">
            <LogoMark className="h-8 w-8" /> POWER
          </Link>
          <Link href="/#pricing" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-stone hover:text-ink">
            <ArrowLeft size={15} /> See packages
          </Link>
        </div>

        <div className="mb-12 mt-16 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow mb-5">Try us out</p>
            <h1 className="display text-[clamp(2.4rem,6vw,5.2rem)]">
              Start with <span className="font-bold">one.</span>
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-stone">
              Not ready for a package? Pick exactly what you want to try — a single video, a graphic, a 3D animation or a strategy call. All prices in US dollars (USD).
            </p>
            <SaleBanner className="mt-5" />
          </div>
        </div>

        <TryPicker />
      </div>
    </main>
  );
}
