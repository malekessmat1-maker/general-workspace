import type { Metadata } from "next";
import { ExplainerCreate } from "@/components/motion/ExplainerCreate";
import { motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "Make an explainer", robots: { index: false } };

export default async function ExplainerPage() {
  const { healthy } = await motionPage("/motion/explainer", ["explainer"]);
  return <ExplainerCreate healthy={healthy} />;
}
