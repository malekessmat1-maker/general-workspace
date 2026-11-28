import type { Metadata } from "next";
import { AiVideoStudio } from "@/components/motion/AiVideoStudio";
import { COMING_SOON_FEATURES } from "@/lib/epoch/features";
import { motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "AI video", robots: { index: false } };

const TOOLS = ["sketch_footage", "ai_effects", "ai_characters"] as const;

/**
 * Sketch → footage, AI effects, AI characters: each behind its own switch (features.ts) and premium AI video being on
 * for the customer (lib/premium). With a switch on but premium video off, the page says "coming soon".
 */
export default async function AiVideoPage({ searchParams }: { searchParams: Promise<{ tool?: string }> }) {
  await motionPage("/motion/ai", COMING_SOON_FEATURES);
  const t = (await searchParams).tool;
  return <AiVideoStudio initial={(TOOLS as readonly string[]).includes(t ?? "") ? (t as (typeof TOOLS)[number]) : null} />;
}
