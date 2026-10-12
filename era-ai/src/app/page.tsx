import { videoProviderEnabled } from "@/lib/video/config";
import { CaptionShowcase } from "@/components/home/CaptionShowcase";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { LooksGallery } from "@/components/home/LooksGallery";
import { MindToMotion } from "@/components/home/MindToMotion";
import { MotionTypes } from "@/components/home/MotionTypes";
import { MotionLibrary } from "@/components/home/MotionLibrary";
import { PaletteBand } from "@/components/home/PaletteBand";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { Process } from "@/components/home/Process";

export default function HomePage() {
  return (
    <>
      <Hero studio={videoProviderEnabled()} />
      <MindToMotion />
      <Process />
      <CaptionShowcase />
      <LooksGallery />
      <MotionTypes />
      <MotionLibrary />
      <PaletteBand />
      <PricingTeaser />
      <Faq />
      <FinalCta />
    </>
  );
}
