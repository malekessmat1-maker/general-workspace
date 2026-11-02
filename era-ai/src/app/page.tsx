import { claudeHealth } from "@/lib/claude/server";
import { CaptionShowcase } from "@/components/home/CaptionShowcase";
import { Faq } from "@/components/home/Faq";
import { FinalCta } from "@/components/home/FinalCta";
import { Hero } from "@/components/home/Hero";
import { LooksGallery } from "@/components/home/LooksGallery";
import { IntroOpening } from "@/components/home/IntroOpening";
import { MotionLibrary } from "@/components/home/MotionLibrary";
import { PricingTeaser } from "@/components/home/PricingTeaser";
import { Blueprint } from "@/components/home/Blueprint";
import { EditPlan } from "@/components/home/EditPlan";
import { AiCinema } from "@/components/home/cinema/AiCinema";
import { DraftsScene } from "@/components/home/cinema/DraftsScene";
import { FormatMorph } from "@/components/home/cinema/FormatMorph";
import { MadeWithWall } from "@/components/home/cinema/MadeWithWall";
import { StyleReel } from "@/components/home/cinema/StyleReel";

/** Each data-chapter becomes a marker on the timeline at the bottom of the screen. */
export default function HomePage() {
  return (
    <>
      <IntroOpening />
      <div data-chapter="Opening">
        <Hero studio={claudeHealth().mode !== "off"} />
      </div>
      <div data-chapter="The problem"><DraftsScene /></div>
      <div data-chapter="The edit"><EditPlan /></div>
      <div data-chapter="Styles"><StyleReel /></div>
      <div data-chapter="How it works"><Blueprint /></div>
      <div data-chapter="Formats"><FormatMorph /></div>
      <div data-chapter="Captions"><CaptionShowcase /></div>
      <div data-chapter="AI films"><AiCinema /></div>
      <div data-chapter="Samples"><MadeWithWall /></div>
      <div data-chapter="Looks"><LooksGallery /><MotionLibrary /></div>
      <div data-chapter="Pricing"><PricingTeaser /></div>
      <div data-chapter="FAQ"><Faq /></div>
      <div data-chapter="Your turn"><FinalCta /></div>
    </>
  );
}
