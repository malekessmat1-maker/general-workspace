"use client";
import { Showcase } from "./Showcase";
import { MotionShowcase } from "./MotionShowcase";
import { Services } from "./Services";
import { Pricing } from "./Pricing";
import { Process } from "./Process";
import { Boost } from "./Boost";
import { PortalPreview } from "./PortalPreview";
import { About } from "./About";
import { Faq } from "./Faq";
import { Contact } from "./Contact";
import { Footer } from "./Footer";

export function HomeSections() {
  return (
    <>
      <Showcase />
      <MotionShowcase />
      <Services />
      <Pricing />
      <Process />
      <Boost />
      <PortalPreview />
      <About />
      <Faq />
      <Contact />
      <Footer />
    </>
  );
}
