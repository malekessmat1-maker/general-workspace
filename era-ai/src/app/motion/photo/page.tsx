import type { Metadata } from "next";
import { AnimatePhoto } from "@/components/motion/AnimatePhoto";
import { motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "Animate a photo", robots: { index: false } };

export default async function PhotoPage() {
  const { healthy } = await motionPage("/motion/photo", ["camera"]);
  return <AnimatePhoto healthy={healthy} />;
}
