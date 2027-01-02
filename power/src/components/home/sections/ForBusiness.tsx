"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BUSINESS_SERVICES, startingPrice } from "@/lib/business";
import { formatPrice } from "@/lib/catalog";
import { salePrice } from "@/lib/sale";

/** Homepage band pointing businesses to their own page. */
export function ForBusiness() {
  return (
    <section id="business" aria-labelledby="business-title" className="scroll-mt-24 bg-white px-4 pb-24 sm:px-6 md:pb-32 lg:px-10">
      <div className="relative mx-auto max-w-[1360px] overflow-hidden rounded-[36px] bg-ink p-7 text-white sm:p-12 lg:p-16">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-crimson/35 blur-[110px]" />
        <div className="relative grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/55">For businesses</p>
            <h2 id="business-title" className="display mt-4 text-[clamp(2.2rem,5vw,4.4rem)]">
              Running a business? <span className="font-bold">Apply.</span>
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/65">
              Launch videos, motion graphics, logos, websites and more. Pick what you need, see the price range, and we email you a quote.
            </p>
            <Link href="/business" data-track="cta:business:home" className="mt-8 inline-flex h-13 min-h-12 items-center gap-2 rounded-full bg-crimson px-7 text-[15px] font-medium text-white transition hover:brightness-110">
              See business services <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {BUSINESS_SERVICES.map((s) => (
              <li key={s.id}>
                <Link href="/business" className="block h-full rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 transition hover:bg-white/[0.12]">
                  <span className="block text-[14px] font-medium leading-tight">{s.name}</span>
                  <span className="mt-1.5 block font-mono text-[11px] text-white/55">from {formatPrice(salePrice(startingPrice(s)))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
