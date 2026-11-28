import type { Metadata } from "next";
import { SketchToVideo } from "@/components/motion/SketchToVideo";
import { motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "Sketch to video", robots: { index: false } };

export default async function SketchPage() {
  const { enabled, healthy } = await motionPage("/motion/sketch", ["sketch"]);
  return <SketchToVideo healthy={healthy} footageSoon={enabled.includes("sketch_footage")} />;
}
