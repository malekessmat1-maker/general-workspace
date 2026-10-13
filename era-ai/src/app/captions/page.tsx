import type { Metadata } from "next";
import { CaptionShowcase } from "@/components/home/CaptionShowcase";

export const metadata: Metadata = {
  title: "Caption styles and animations",
  description: "Every caption look and animation, compared on the same sentence and shot, with an adjustable speed.",
  alternates: { canonical: "/captions" },
};

export default function CaptionsPage() {
  return <CaptionShowcase />;
}
