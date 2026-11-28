import type { Metadata } from "next";
import { MotionHome } from "@/components/motion/MotionHome";
import { COMING_SOON_FEATURES, MOTION_FEATURES } from "@/lib/epoch/features";
import { motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "Motion", robots: { index: false } };

/** Motion: explainers, animated photos and sketches (each behind its own off-by-default switch, features.ts). */
export default async function MotionPage() {
  const { enabled, healthy } = await motionPage("/motion", [...MOTION_FEATURES, ...COMING_SOON_FEATURES]);
  return <MotionHome enabled={enabled} healthy={healthy} />;
}
