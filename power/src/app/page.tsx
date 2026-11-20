import type { Metadata } from "next";
import { HomeExperience } from "@/components/home/HomeExperience";
import { HomeSections } from "@/components/home/sections";
import { CURRENCY, PACKAGES, categoryLabel } from "@/lib/catalog";
import { salePrice } from "@/lib/sale";
import { SOCIAL } from "@/lib/social";
import { BUSINESS_EMAIL } from "@/lib/business";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Tells search engines who the business is. Add social profile URLs as `sameAs` on the organization when available. */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "POWER Studios",
      alternateName: ["POWER", "Power Studios", "powerstudios"],
      slogan: "Content that commands attention.",
      sameAs: SOCIAL.map((s) => s.url),
      areaServed: "Worldwide",
      url: siteUrl,
      logo: `${siteUrl}/icon.svg`,
      description:
        "A premium content production studio: long-form and short-form editing, motion design and Blender 3D, content strategy, scripting and distribution.",
      email: BUSINESS_EMAIL,
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: BUSINESS_EMAIL, availableLanguage: ["English", "Arabic"] },
      knowsAbout: ["Video editing", "YouTube editing", "Short-form video editing", "Podcast editing", "Motion graphics", "Blender 3D animation", "Content strategy"],
      makesOffer: PACKAGES.filter((p) => p.category !== "trial").map((p) => ({
        "@type": "Offer",
        name: `${categoryLabel(p.category)} ${p.name} — ${p.videoLabel}`,
        description: p.positioning,
        price: salePrice(p.price).toFixed(2),
        priceCurrency: CURRENCY,
        url: `${siteUrl}/#pricing`,
        itemOffered: { "@type": "Service", name: `${categoryLabel(p.category)} video editing — ${p.name}` },
      })),
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "POWER Studios",
      alternateName: ["POWER", "Power Studios", "powerstudios", "powerstudios.online"],
      url: siteUrl,
      publisher: { "@id": `${siteUrl}/#organization` },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <noscript>
        <style>{`.boot-veil{display:none}`}</style>
      </noscript>
      <HomeExperience>
        <HomeSections />
      </HomeExperience>
    </>
  );
}
