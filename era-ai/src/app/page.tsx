import { claudeHealth } from "@/lib/claude/server";
import { CaptionShowcase } from "@/components/home/CaptionShowcase";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { LooksGallery } from "@/components/home/LooksGallery";
import { IntroOpening } from "@/components/home/IntroOpening";
import { MotionTypes } from "@/components/home/MotionTypes";
import { MotionLibrary } from "@/components/home/MotionLibrary";
import { PaletteBand } from "@/components/home/PaletteBand";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { Blueprint } from "@/components/home/Blueprint";
import { EditPlan } from "@/components/home/EditPlan";
import { DraftsScene } from "@/components/home/cinema/DraftsScene";
import { MadeWithWall } from "@/components/home/cinema/MadeWithWall";
import { StyleReel } from "@/components/home/cinema/StyleReel";

export default function HomePage() {
  return (
    <>
      <IntroOpening />
      <Hero studio={claudeHealth().mode !== "off"} />
      <DraftsScene />
      <EditPlan />
      <StyleReel />
      {/* Previous design: <Process /> (see design-backups/README.md) */}
      <Blueprint />
      <CaptionShowcase />
      <MadeWithWall />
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
