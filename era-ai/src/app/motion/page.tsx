import type { Metadata } from "next";
import { MotionLibrary } from "@/components/home/MotionLibrary";
import { MotionTypes } from "@/components/home/MotionTypes";
import { PaletteBand } from "@/components/home/PaletteBand";

export const metadata: Metadata = {
  title: "Motion types, styles and palettes",
  description: "Pop-ups, hybrid and full motion explained with illustrative samples, plus the motion style library and colour palettes.",
  alternates: { canonical: "/motion" },
};

export default function MotionPage() {
  return (
    <>
      <MotionTypes />
      <MotionLibrary />
      <PaletteBand />
    </>
  );
}
