import { videoProviderEnabled } from "@/lib/video/config";
import { DemoSection } from "@/components/home/DemoSection";
import { Examples } from "@/components/home/Examples";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { Process } from "@/components/home/Process";
import { TemplatesTeaser } from "@/components/home/TemplatesTeaser";

/** Hero → examples → how it works → live demo → templates → pricing → create. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Examples />
      <Process />
      <DemoSection />
      <TemplatesTeaser />
      <PricingTeaser />
      <FinalCta studio={videoProviderEnabled()} />
    </>
  );
}
