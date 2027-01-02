import type { Metadata } from "next";
import { claudeHealth } from "@/lib/claude/server";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { LooksGallery } from "@/components/home/LooksGallery";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { BeforeAfterSection } from "@/components/home/BeforeAfterSection";
import { EditPlan } from "@/components/home/EditPlan";
import { CaptionShowcase } from "@/components/home/CaptionShowcase";
import { HowItWorks } from "@/components/home/HowItWorks";
import { SmartFeatures } from "@/components/home/SmartFeatures";
import { BrandKitSection } from "@/components/home/BrandKitSection";
import { CinematicStyles } from "@/components/home/CinematicStyles";
import { RealWork } from "@/components/home/RealWork";
import { TrustLine } from "@/components/home/TrustLine";
import { MadeWithWall } from "@/components/home/cinema/MadeWithWall";
import { StyleReel } from "@/components/home/cinema/StyleReel";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { languageAlternates } from "@/content/i18n";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: languageAlternates() },
};

/**
 * The homepage tells one story: a raw recording next to a finished edit → more before/afters → the edit plan (a speaker
 * clip with word-by-word captions and the plan beside it) → how it works → the edit styles → what the editor decides
 * for you → your brand → finished samples → pricing → privacy and questions → your turn. Each data-chapter becomes a
 * marker on the timeline at the bottom of the screen.
 *
 * No longer rendered here (components kept, see HANDOVER.md §13): IntroOpening, TunnelHero (replaced by the
 * before/after hero), DraftsScene, EditStack (replaced by HowItWorks), FormatMorph, CaptionShowcase, AiCinema,
 * FieldReel.
 */
export default function HomePage() {
  return (
    <>
      <div data-chapter="Opening">
        <Hero studio={claudeHealth().mode !== "off"} />
      </div>
      <div data-chapter="Before / after"><BeforeAfterSection /></div>
      <div data-chapter="The edit"><EditPlan /></div>
      <div data-chapter="Captions"><CaptionShowcase /></div>
      <div data-chapter="How it works"><HowItWorks /></div>
      <div data-chapter="Styles">
        <StyleReel />
        <CinematicStyles />
        <LooksGallery />
      </div>
      <div data-chapter="Smart editing"><SmartFeatures /></div>
      <div data-chapter="Brand kit"><BrandKitSection /></div>
      <div data-chapter="Samples">
        <RealWork />
        <MadeWithWall />
      </div>
      <div data-chapter="Pricing"><PricingTeaser /></div>
      <div data-chapter="FAQ">
        <TrustLine />
        <Faq />
      </div>
      <div data-chapter="Your turn">
        <FinalCta />
        <div className="border-t border-line">
          <div className="container-era flex flex-wrap items-center justify-between gap-3 py-6">
            <p className="text-sm text-muted">Era in your language</p>
            <LanguageSwitcher current="en" />
          </div>
        </div>
      </div>
    </>
  );
}
