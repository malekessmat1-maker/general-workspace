"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { type MotionCategoryId, stylesIn } from "@/content/motionLibrary";
import { cn } from "@/lib/cn";
import { ReelClip } from "./ReelClip";
import type { ReelId } from "./reel";

type Field = { name: string; line: string; category: MotionCategoryId; clips: [ReelId, string][] };

const FIELDS: Field[] = [
  { name: "Creators", line: "Hooks, captions and pace that hold attention past the first second.", category: "creators", clips: [["creator-tips", "Creator tips"], ["small-room", "Room makeover"], ["dance", "Dance studio"]] },
  { name: "YouTube & podcasts", line: "Turn long recordings into clips people finish.", category: "podcasts", clips: [["podcast", "Podcast promo"], ["interview", "Interview tips"], ["boxing", "Boxing basics"]] },
  { name: "Food & drink", line: "Make the menu look as good as it tastes.", category: "food", clips: [["burger", "Burger launch"], ["coffee-roasters", "Coffee roasters"], ["steak", "Perfect steak"]] },
  { name: "Fitness", line: "High-energy edits for gyms, coaches and studios.", category: "fitness", clips: [["gym", "Gym promo"], ["fitness", "Training tips"], ["yoga", "Yoga studio"]] },
  { name: "Beauty & fashion", line: "Soft product moments and lookbooks with attitude.", category: "beauty", clips: [["skincare", "Skincare launch"], ["fashion", "Fashion walk"], ["barber", "Barber shop"]] },
  { name: "Real estate", line: "Listings that move before the first viewing.", category: "realestate", clips: [["home-listing", "Home listing"], ["house", "Buying advice"], ["small-room", "Room makeover"]] },
  { name: "Finance", line: "Numbers people actually understand and remember.", category: "finance", clips: [["compound", "Compound interest"], ["finance", "Money explainer"], ["budget", "Budget rule"]] },
  { name: "Apps & SaaS", line: "Launches and feature reveals built around your product.", category: "tech", clips: [["app-launch", "App launch"], ["app-update", "App update"], ["analytics", "Analytics"]] },
  { name: "Brands & ads", line: "Product films and drops ready for paid social.", category: "ads", clips: [["headphones", "Headphones review"], ["summer-drop", "Summer drop"], ["card-launch", "Card launch"]] },
  { name: "Travel & cars", line: "Places and machines, cut to make people want to go.", category: "documentary", clips: [["dubai", "48 hours in Dubai"], ["surf", "Surf camp"], ["car", "Car detailing"]] },
  { name: "Events & weddings", line: "Promos before the day and films after it.", category: "events", clips: [["conference", "Conference promo"], ["wedding", "Wedding film"], ["year-recap", "Year recap"]] },
  { name: "Education", line: "Lessons with the clarity of your best teacher.", category: "education", clips: [["language", "Learn a language"], ["sleep", "Sleep science"], ["dog", "Dog training"]] },
];

/** Pick your field, see real edits made for it. Replaces the code-drawn style tiles on the homepage. */
export function FieldReel() {
  const [active, setActive] = useState(0);
  const field = FIELDS[active];
  const motionStyle = stylesIn(field.category)[0]?.id;

  return (
    <section id="motion-library" aria-labelledby="motion-library-title" className="relative overflow-hidden bg-[#08080a] py-20 text-white md:py-32">
      <div aria-hidden className="pointer-events-none absolute -right-40 top-10 size-[44rem] bg-[radial-gradient(closest-side,rgba(255,90,31,0.16),transparent)]" />
      <div className="container-era relative">
        <p className="t-label text-accent">Every field</p>
        <h2 id="motion-library-title" className="t-h1 mt-5 max-w-[15ch]">
          Made for <span className="font-serif font-normal italic text-accent [font-variation-settings:normal]">what you make.</span>
        </h2>

        <div className="mt-10 grid gap-8 md:mt-14 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-14">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:px-0" aria-label="Choose a field">
            {FIELDS.map((f, i) => (
              <li key={f.name} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    "group flex min-h-11 w-full items-center justify-between gap-3 whitespace-nowrap rounded-full border px-4 text-left transition-colors lg:rounded-none lg:border-0 lg:border-b lg:border-white/10 lg:px-0 lg:py-2.5 lg:font-display lg:text-2xl lg:font-semibold lg:tracking-[-0.025em]",
                    i === active ? "border-white bg-white text-black lg:bg-transparent lg:text-white" : "border-white/20 text-white/70 hover:text-white lg:text-white/40",
                  )}
                >
                  {f.name}
                  <i aria-hidden className={cn("hidden h-2 w-2 rounded-full bg-accent shadow-[0_0_12px_#ff5a1f] transition-opacity lg:block", i === active ? "opacity-100" : "opacity-0")} />
                </button>
              </li>
            ))}
          </ul>

          <div className="min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <m.div key={field.name} initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-xl text-lg text-white/80">{field.line}</p>
                  <Link href={motionStyle ? `/style-lab?motion=${motionStyle}` : "/style-lab"} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 px-4 text-sm font-medium transition-colors hover:border-white">
                    Start with this look <ArrowUpRight className="size-4" aria-hidden />
                  </Link>
                </div>
                <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4 [perspective:1400px]">
                  {field.clips.map(([id, label], i) => (
                    <figure key={id} className={cn("min-w-0 transition-transform duration-500", i === 0 && "lg:[transform:rotateY(7deg)]", i === 1 && "lg:-translate-y-3", i === 2 && "lg:[transform:rotateY(-7deg)]")}>
                      <div className="overflow-hidden rounded-[var(--radius-md)] shadow-[0_34px_70px_-34px_rgba(0,0,0,0.95)] ring-1 ring-white/15">
                        <ReelClip id={id} label={`${label}, sample edit`} />
                      </div>
                      <figcaption className="mt-2 truncate text-xs text-white/65 sm:text-sm">{label}</figcaption>
                    </figure>
                  ))}
                </div>
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
