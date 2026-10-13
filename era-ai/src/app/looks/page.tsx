import type { Metadata } from "next";
import { LooksGallery } from "@/components/home/LooksGallery";

export const metadata: Metadata = {
  title: "Looks — editing styles",
  description: "Sixteen editing styles, from speed ramps to film burns, each shown as an illustrative edit. Pick one when you create.",
  alternates: { canonical: "/looks" },
};

export default function LooksPage() {
  return <LooksGallery />;
}
