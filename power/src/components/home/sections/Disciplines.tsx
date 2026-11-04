"use client";
import { LogoMark } from "@/components/ui/Logo";

const DISCIPLINES = ["Long-form editing", "Short-form editing", "Motion design", "Blender 3D", "Content strategy", "Distribution"];

export function Disciplines() {
  return (
    <section aria-label="What POWER does" className="relative z-10 overflow-hidden bg-crimson py-5 text-white md:py-7">
      <div className="flex w-max" style={{ animation: "marquee 38s linear infinite" }} aria-hidden="true">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {DISCIPLINES.map((d) => (
              <span key={d} className="display flex items-center gap-6 pr-6 text-[clamp(1.8rem,4vw,3.6rem)] uppercase md:gap-10 md:pr-10">
                {d}
                <LogoMark className="h-6 w-6 md:h-9 md:w-9" color="#fff" />
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="sr-only">{DISCIPLINES.join(", ")}</p>
    </section>
  );
}
