"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MotionLibraryPicker } from "@/components/motion/MotionLibraryPicker";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { motionCategories, motionStyles } from "@/content/motionLibrary";

export function MotionLibrary() {
  return (
    <section id="motion-library" aria-labelledby="motion-library-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <Reveal>
        <SectionHeader
          id="motion-library-title"
          code="00:04"
          eyebrow="Motion library"
          title="Full motion for every field."
          lead={`${motionStyles.length} motion styles across ${motionCategories.length - 1} fields — YouTubers, creators, agencies, ads, real estate, gaming and more — plus a General set that works for anyone. Pick a category, then a style.`}
        />
        </Reveal>
        <Reveal className="mt-14 md:mt-20" delay={0.1}>
          <MotionLibraryPicker
            action={(s) => (
              <Link href={`/style-lab?motion=${s.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-accent-ink underline-offset-4 hover:underline">
                Use this style <ArrowRight className="size-3" aria-hidden />
              </Link>
            )}
          />
        </Reveal>
      </div>
    </section>
  );
}
