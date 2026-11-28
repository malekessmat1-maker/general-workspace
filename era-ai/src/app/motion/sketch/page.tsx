import type { Metadata } from "next";
import { SketchToVideo } from "@/components/motion/SketchToVideo";
import { aiVideoReady, motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "Sketch to video", robots: { index: false } };

export default async function SketchPage() {
  const { enabled, healthy } = await motionPage("/motion/sketch", ["sketch"]);
  const footageSoon = enabled.includes("sketch_footage");
  return <SketchToVideo healthy={healthy} footageSoon={footageSoon} footageReady={footageSoon && (await aiVideoReady())} />;
}
