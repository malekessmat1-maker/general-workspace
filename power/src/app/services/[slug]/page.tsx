import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, Gift } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { SaleBanner } from "@/components/SaleBanner";
import { TikTokEvent } from "@/components/TikTokEvent";
import { SERVICE_PAGES, getServicePage } from "@/lib/servicePages";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const dynamicParams = false;
export function generateStaticParams() {
  return SERVICE_PAGES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = getServicePage((await params).slug);
  if (!s) return {};
  return {
    title: { absolute: s.metaTitle },
    description: s.description,
    alternates: { canonical: `/services/${s.slug}` },
    openGraph: { title: s.metaTitle, description: s.description, url: `${siteUrl}/services/${s.slug}`, siteName: "POWER Studios", type: "website" },
  };
}

export default async function ServicePageView({ params }: { params: Promise<{ slug: string }> }) {
  const s = getServicePage((await params).slug);
  if (!s) notFound();
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: `${s.name} — POWER Studios`,
        serviceType: s.name,
        description: s.description,
        url: `${siteUrl}/services/${s.slug}`,
        provider: { "@id": `${siteUrl}/#organization`, "@type": "Organization", name: "POWER Studios", url: siteUrl },
        areaServed: "Worldwide",
      },
      {
        "@type": "FAQPage",
        mainEntity: s.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "POWER Studios", item: siteUrl },
          { "@type": "ListItem", position: 2, name: s.name, item: `${siteUrl}/services/${s.slug}` },
        ],
      },
    ],
  };
  const others = SERVICE_PAGES.filter((o) => o.slug !== s.slug);
  return (
    <main className="min-h-dvh bg-white px-4 pb-24 pt-8 text-ink sm:px-6 lg:px-10">
      <TikTokEvent event="ViewContent" props={{ content_type: "product", contents: [{ content_id: s.slug, content_name: s.name }] }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-[1100px]">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold" aria-label="POWER Studios home">
            <LogoMark className="h-8 w-8" /> POWER
          </Link>
          <Link href="/#services" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-stone hover:text-ink">
            <ArrowLeft size={15} /> All services
          </Link>
        </div>

        <header className="mt-16 max-w-3xl">
          <p className="eyebrow mb-5">POWER Studios · {s.name}</p>
          <h1 className="display text-[clamp(2.3rem,5.6vw,4.6rem)]">{s.h1}</h1>
          <div className="mt-6 space-y-4 text-[16px] leading-relaxed text-stone">
            {s.intro.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
          <SaleBanner className="mt-6" />
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={s.cta.href} className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14.5px] font-medium text-white">
              {s.cta.label} <ArrowUpRight size={16} />
            </Link>
            {s.tryHref && s.tryHref !== s.cta.href && (
              <Link href={s.tryHref} className="inline-flex h-12 items-center rounded-full bg-paper px-6 text-[14.5px] font-medium hairline">
                Start with one video
              </Link>
            )}
            <Link href="/free-video" className="inline-flex h-12 items-center gap-2 rounded-full border border-crimson/40 px-6 text-[14.5px] font-medium text-crimson">
              <Gift size={16} /> Apply for a free video
            </Link>
          </div>
        </header>

        <section className="mt-16 grid gap-6 md:grid-cols-2" aria-label="What's included">
          <div className="rounded-[28px] bg-paper p-7 hairline">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">What POWER Studios delivers</h2>
            <ul className="mt-5 space-y-3">
              {s.includes.map((i) => (
                <li key={i} className="flex gap-3 text-[14.5px]">
                  <Check size={17} className="mt-0.5 shrink-0 text-crimson" /> {i}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[28px] bg-ink p-7 text-white">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Made for</h2>
            <ul className="mt-5 space-y-3">
              {s.forWho.map((i) => (
                <li key={i} className="flex gap-3 text-[14.5px] text-white/85">
                  <Check size={17} className="mt-0.5 shrink-0 text-crimson-soft" /> {i}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[13px] leading-relaxed text-white/60">
              Pay securely with card or Apple Pay, get your private client code by email, and follow every step in your BOOSTER portal.
            </p>
          </div>
        </section>

        <section className="mt-16 max-w-3xl" aria-labelledby="faq-h">
          <h2 id="faq-h" className="text-[24px] font-semibold tracking-[-0.03em]">
            Frequently asked questions
          </h2>
          <dl className="mt-6 divide-y divide-line border-y border-line">
            {s.faq.map((f) => (
              <div key={f.q} className="py-5">
                <dt className="text-[15.5px] font-medium">{f.q}</dt>
                <dd className="mt-1.5 text-[14.5px] leading-relaxed text-stone">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="mt-16" aria-label="More services from POWER Studios">
          <p className="eyebrow mb-4">More from POWER Studios</p>
          <div className="flex flex-wrap gap-2">
            {others.map((o) => (
              <Link key={o.slug} href={`/services/${o.slug}`} className="rounded-full bg-paper px-4 py-2 text-[13.5px] font-medium hairline hover:bg-mist">
                {o.name}
              </Link>
            ))}
            <Link href="/business" className="rounded-full bg-paper px-4 py-2 text-[13.5px] font-medium hairline hover:bg-mist">
              Business services
            </Link>
          </div>
        </nav>
      </div>
    </main>
  );
}
