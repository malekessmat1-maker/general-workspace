import { videoProviderEnabled } from "@/lib/video/config";
import { AboutExamples } from "@/components/home/AboutExamples";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { HashCompat } from "@/components/home/HashCompat";
import { HomeHero } from "@/components/home/HomeHero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { IntroOpening } from "@/components/home/IntroOpening";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { StylePreview } from "@/components/home/StylePreview";
import { UseCases } from "@/components/home/UseCases";

/**
 * Homepage: promise + one playable result, three examples, how it works, a compact style preview,
 * pricing examples, then honest notes, FAQ and a final call to action. The full caption, look and
 * motion catalogues live on /captions, /looks and /motion.
 */
export default function HomePage() {
  return (
    <>
      <HashCompat />
      <IntroOpening />
      <HomeHero />
      <UseCases />
      <HowItWorks studio={videoProviderEnabled()} />
      <StylePreview />
      <PricingTeaser />
      <AboutExamples />
      <Faq />
      <FinalCta />
    </>
  );
}
