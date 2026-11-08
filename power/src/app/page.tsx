import type { Metadata } from "next";
import { HomeExperience } from "@/components/home/HomeExperience";
import { HomeSections } from "@/components/home/sections";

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
      url: siteUrl,
      logo: `${siteUrl}/icon.svg`,
      description:
        "A premium content production studio: long-form and short-form editing, motion design and Blender 3D, content strategy, scripting and distribution.",
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "POWER Studios",
      alternateName: ["POWER", "Power Studios"],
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
