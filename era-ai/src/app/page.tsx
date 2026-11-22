import type { Metadata } from "next";
import { claudeHealth } from "@/lib/claude/server";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { HowItWorks } from "@/components/home/HowItWorks";
import { SampleGrid } from "@/components/home/SampleGrid";
import { TrustLine } from "@/components/home/TrustLine";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { languageAlternates } from "@/content/i18n";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: languageAlternates() },
};

/**
 * The homepage, kept short (2026-11 declutter): the opener with real Era edits and the prompt box → how it works →
 * examples → pricing → questions → one last call to action.
 *
 * No longer rendered here (components kept, see HANDOVER.md §13): HomeHero (before/after of hand-made spec edits),
 * BeforeAfterSection, StyleReel, CinematicStyles, LooksGallery, SmartFeatures, BrandKitSection, RealWork, MadeWithWall,
 * plus the older IntroOpening, TunnelHero, DraftsScene, EditPlan, EditStack, FormatMorph, CaptionShowcase, AiCinema,
 * FieldReel. Without data-chapter sections the bottom timeline rail stays hidden.
 */
export default function HomePage() {
  return (
    <>
      <Hero studio={claudeHealth().mode !== "off"} />
      <HowItWorks />
      <SampleGrid />
      <PricingTeaser />
      <TrustLine />
      <Faq />
      <FinalCta />
      <div className="border-t border-line">
        <div className="container-era flex flex-wrap items-center justify-between gap-3 py-6">
          <p className="text-sm text-muted">Era in your language</p>
          <LanguageSwitcher current="en" />
        </div>
      </div>
    </>
  );
}
