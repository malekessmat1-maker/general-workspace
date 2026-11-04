"use client";

import { useEffect, type ReactNode } from "react";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { PowerMeter } from "./PowerMeter";
import { SmoothScroll } from "@/components/SmoothScroll";
import { releaseIntroGate } from "@/lib/introGate";

export function HomeExperience({ children }: { children?: ReactNode }) {
  useEffect(() => {
    releaseIntroGate();
  }, []);

  return (
    <>
      <SmoothScroll />
      <Nav />
      <PowerMeter />
      <main id="content">
        <Hero />
        {children}
      </main>
    </>
  );
}
