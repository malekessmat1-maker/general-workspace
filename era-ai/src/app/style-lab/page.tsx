import type { Metadata } from "next";
import { StyleLab } from "@/components/style-lab/StyleLab";
import { Eyebrow } from "@/components/ui/Eyebrow";

export const metadata: Metadata = {
  title: "Style Test — build your caption and motion style",
  description:
    "Six choices, then review: caption look, animation, colour and size, motion, look and palette. Every option plays a live example, and your choices are attached to your next project.",
  alternates: { canonical: "/style-lab" },
};

export default function StyleLabPage() {
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <header className="mb-10 grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow>Style Test</Eyebrow>
          <h1 className="t-h1 mt-5">Show us how it should look.</h1>
        </div>
        <p className="t-lead lg:col-span-5">
          Six choices, then review: captions, animation, colour, motion, look and palette. Every option plays live — or take the
          recommended style in one click. Your answers are attached to your next project.
        </p>
      </header>
      <StyleLab />
    </div>
  );
}
