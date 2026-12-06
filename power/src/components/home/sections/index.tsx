"use client";
import { Showcase } from "./Showcase";
import { Services } from "./Services";
import { Pricing } from "./Pricing";
import { ForBusiness } from "./ForBusiness";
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
      <Services />
      <Pricing />
      <ForBusiness />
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
