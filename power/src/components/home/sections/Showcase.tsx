"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { ArrowUpRight, X } from "lucide-react";
import { SplitReveal } from "@/components/ui/Reveal";
import { scrollToHash } from "@/components/SmoothScroll";
import { ArtCanvas } from "./ArtCanvas";
import type { ArtKind } from "./art";
import { BeforeAfter } from "./BeforeAfter";
import { Studio3D } from "./media/Studio3D";
import type { StudioVariant } from "./media/Studio3DScene";
import { EndScreen, HookVariants, StreamAlerts, SubscribeOverlay } from "./media/CreatorMotion";
import { GradeCompare } from "./media/GradeCompare";
import { EditorTimeline } from "./media/EditorTimeline";
import { VerticalShort, type ShortScript } from "./media/VerticalShort";

export const SHOWCASE_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "long", label: "Long-form editing" },
  { id: "short", label: "Short-form editing" },
  { id: "motion", label: "Motion graphics" },
  { id: "blender", label: "3D Blender animation" },
  { id: "transformation", label: "Content transformation" },
  { id: "strategy", label: "Content strategy" },
] as const;
type Cat = (typeof SHOWCASE_CATEGORIES)[number]["id"];

interface Item {
  id: string;
  cat: Exclude<Cat, "all">;
  title: string;
  format: string;
  art: ArtKind;
  seed: number;
  span: string;
  blurb: string;
  craft: string[];
  /** Real footage / real-time 3D in place of the procedural artwork. */
  media?: Media;
}

type Media =
  | { type: "3d"; variant: StudioVariant }
  | { type: "component"; name: "subscribe" | "endscreen" | "alerts" | "hooks" }
  | { type: "grade"; src: string; poster: string }
  | { type: "timeline"; src: string; poster: string; strip: string; compact?: boolean }
  | { type: "short"; src: string; poster: string; script: ShortScript };

const M = (name: string) => ({ src: `/media/${name}.mp4`, poster: `/media/${name}.jpg` });

const ITEMS: Item[] = [
  { id: "w1", cat: "long", title: "YouTube video edit", format: "16:9 · Long-form", art: "timeline", seed: 7, media: { type: "timeline", ...M("yt-edit"), strip: "/media/strip-yt-edit.jpg" }, span: "col-span-2 row-span-4 md:col-span-8 md:row-span-5", blurb: "A creator's talking-head video cut for retention: the hook up front, B-roll on every beat, punch-ins, kinetic captions and a subscribe moment that lands.", craft: ["Retention editing", "B-roll & punch-ins", "Kinetic captions", "Subscribe moments"] },
  { id: "w2", cat: "short", title: "TikTok food creator", format: "9:16 · Short-form", art: "vertical", seed: 9, media: { type: "short", ...M("food-short"), script: { part: 1, parts: 4 } }, span: "col-span-1 row-span-5 md:col-span-4 md:row-span-7", blurb: "Hook in the first second, fast cuts on the beat and word-by-word captions that work with the sound off — the format TikTok and Reels reward.", craft: ["Hook placement", "Beat-synced cuts", "Word-by-word captions"] },
  { id: "w3", cat: "motion", title: "Animated subscribe button", format: "1:1 · Motion graphics", art: "ribbons", seed: 5, media: { type: "component", name: "subscribe" }, span: "col-span-1 row-span-3 md:col-span-4 md:row-span-4", blurb: "The subscribe moment, designed: the button flips, the bell rings and notifications turn on — timed to the line where the viewer is most convinced.", craft: ["Subscribe animations", "Call-to-action timing", "Brand-matched UI motion"] },
  { id: "w4", cat: "blender", title: "3D channel intro", format: "4:5 · Blender 3D", art: "spheres", seed: 3, media: { type: "3d", variant: "intro" }, span: "col-span-1 row-span-4 md:col-span-4 md:row-span-5", blurb: "A short 3D intro built from a creator's own world — play button, bell, like and comment rendered as glossy studio objects — that makes a channel feel like a show.", craft: ["3D modelling", "Studio lighting", "Channel identity"] },
  { id: "w5", cat: "transformation", title: "Raw to cinematic", format: "16:9 · Transformation", art: "transform", seed: 6, media: { type: "grade", ...M("vlog-street") }, span: "col-span-2 row-span-3 md:col-span-8 md:row-span-4", blurb: "A street vlog straight off the camera versus graded: contrast, skin tones and colour that make a creator's footage look like a film.", craft: ["Cinematic colour grading", "Skin-tone balance", "Look development"] },
  { id: "w6", cat: "strategy", title: "Publishing system", format: "Strategy", art: "grid", seed: 4, span: "col-span-1 row-span-4 md:col-span-4 md:row-span-5", blurb: "A content calendar with intent: what to make, when to post it and how each piece feeds the next.", craft: ["Content calendar", "Topic planning", "Repurposing map"] },
  { id: "w7", cat: "motion", title: "YouTube end screen", format: "16:9 · Motion graphics", art: "poster", seed: 2, media: { type: "component", name: "endscreen" }, span: "col-span-1 row-span-3 md:col-span-4 md:row-span-4", blurb: "An end screen that keeps viewers on the channel: \"watch next\" in motion, two suggested videos and a subscribe avatar — the last 20 seconds working for the next video.", craft: ["End screens", "Watch-next design", "Session time"] },
  { id: "w8", cat: "long", title: "Podcast pacing", format: "16:9 · Long-form", art: "waves", seed: 8, span: "col-span-2 row-span-3 md:col-span-4 md:row-span-4", blurb: "Multi-camera podcast edits where dead air disappears and the conversation keeps its energy.", craft: ["Multicam switching", "Audio leveling", "Chapter structure"] },
  { id: "w9", cat: "motion", title: "Stream alerts & overlay", format: "9:16 · Streamer pack", art: "ribbons", seed: 13, media: { type: "component", name: "alerts" }, span: "col-span-1 row-span-5 md:col-span-4 md:row-span-7", blurb: "A streamer pack in the channel's style: follower and subscriber alerts with impact, a facecam frame and a goal bar — so every stream looks like a production.", craft: ["Stream alerts", "Overlays & facecam frames", "Goal bars"] },
  { id: "w10", cat: "short", title: "Stream → Shorts", format: "9:16 · Short-form", art: "vertical", seed: 21, media: { type: "short", ...M("stream-short"), script: { part: 2, parts: 5 } }, span: "col-span-1 row-span-5 md:col-span-4 md:row-span-7", blurb: "The best moment of a Twitch or YouTube stream turned into a vertical short: gameplay on top, facecam below, a punch-in on the hype and captions that carry it.", craft: ["Clip selection from VODs", "Gameplay + facecam layout", "Hype captions"] },
  { id: "w11", cat: "transformation", title: "Stream to montage", format: "16:9 · Transformation", art: "timeline", seed: 17, media: { type: "timeline", ...M("gaming-montage"), strip: "/media/strip-gaming-montage.jpg", compact: true }, span: "col-span-2 row-span-3 md:col-span-4 md:row-span-4", blurb: "Hours of stream VOD reduced to the moments that matter, cut into a montage with glitch transitions, beat zooms and a punchy grade.", craft: ["VOD selects", "Glitch transitions", "Montage pacing"] },
  { id: "w12", cat: "strategy", title: "Hook variations", format: "Strategy", art: "poster", seed: 11, media: { type: "component", name: "hooks" }, span: "col-span-1 row-span-3 md:col-span-4 md:row-span-4", blurb: "Several openings for the same clip, so the strongest first seconds can be tested where the platform allows it.", craft: ["Hook writing", "Variation testing", "Packaging"] },
];

export function Showcase() {
  const [cat, setCat] = useState<Cat>("all");
  const [open, setOpen] = useState<Item | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const catRef = useRef<Cat>("all");
  const busy = useRef(false);
  const fromHeight = useRef<number | null>(null);

  const visibleItems = () => [...(gridRef.current?.querySelectorAll<HTMLElement>("[data-flip]") ?? [])].filter((e) => !e.classList.contains("hidden"));

  /**
   * Filter choreography that never lets the grid collapse: visible cards fade out, the grid
   * smoothly resizes to its new height (cards hidden meanwhile), then the new set fades in.
   * Content below (the before/after demo) only ever moves with the grid's real height.
   */
  const choose = useCallback((next: Cat) => {
    if (next === catRef.current || busy.current) return;
    const grid = gridRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!grid || reduced) {
      catRef.current = next;
      setCat(next);
      return;
    }
    busy.current = true;
    gsap.killTweensOf(grid);
    gsap.to(visibleItems(), {
      opacity: 0,
      y: 14,
      duration: 0.2,
      ease: "power2.in",
      stagger: 0.01,
      overwrite: true,
      onComplete: () => {
        fromHeight.current = grid.offsetHeight;
        catRef.current = next;
        setCat(next);
      },
    });
  }, []);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    const h0 = fromHeight.current;
    if (!grid || h0 == null) return;
    fromHeight.current = null;
    const items = visibleItems();
    gsap.set(items, { opacity: 0, y: 24 });
    grid.style.height = "auto";
    const h1 = grid.offsetHeight;
    grid.style.height = `${h0}px`;
    gsap.to(grid, {
      height: h1,
      duration: Math.min(0.5, 0.25 + Math.abs(h1 - h0) / 4000),
      ease: "power3.inOut",
      onComplete: () => {
        grid.style.height = "";
        ScrollTrigger.refresh();
        gsap.to(items, {
          opacity: 1,
          y: 0,
          duration: 0.55,
          ease: "expo.out",
          stagger: 0.035,
          clearProps: "opacity,transform",
          onComplete: () => {
            busy.current = false;
          },
        });
      },
    });
  }, [cat]);

  // Hero cards dispatch this to deep-link into a category.
  useEffect(() => {
    const on = (e: Event) => {
      const c = (e as CustomEvent<{ category: string }>).detail?.category as Cat;
      if (SHOWCASE_CATEGORIES.some((x) => x.id === c)) choose(c);
      scrollToHash("#work");
    };
    window.addEventListener("power:showcase", on);
    return () => window.removeEventListener("power:showcase", on);
  }, [choose]);

  const openItem = (it: Item, el: HTMLElement) => {
    lastFocus.current = el;
    setOpen(it);
  };
  const close = () => {
    setOpen(null);
    requestAnimationFrame(() => lastFocus.current?.focus());
  };

  return (
    <section id="work" className="relative scroll-mt-24 px-4 py-24 sm:px-6 md:py-36 lg:px-10" aria-labelledby="work-title">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-10 grid gap-6 md:mb-14 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div>
            <p className="eyebrow mb-5">Selected work · 01</p>
            <SplitReveal as="h2" text="Craft you can see in every frame." className="display text-[clamp(2.4rem,6vw,5.2rem)] text-ink" bold={["see"]} />
          </div>
          <p className="max-w-md text-[15px] leading-relaxed text-stone md:justify-self-end">
            The kind of work POWER produces for YouTubers, streamers and short-form creators. The pieces below are demo edits we cut from licensed footage — our client portfolio will be published here.
          </p>
        </div>

        <div role="toolbar" aria-label="Filter work by category" className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {SHOWCASE_CATEGORIES.map((c) => {
            const active = c.id === cat;
            return (
              <button
                key={c.id}
                onClick={() => choose(c.id)}
                aria-pressed={active}
                className={`relative shrink-0 rounded-full px-4 py-2.5 text-[13px] font-medium transition-colors duration-300 ${active ? "bg-ink text-white" : "bg-white text-ink hairline hover:bg-mist"}`}
              >
                {c.label}
                {active && <span className="ml-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-crimson align-middle" />}
              </button>
            );
          })}
        </div>

        <div ref={gridRef} className="grid grid-flow-dense auto-rows-[64px] grid-cols-2 gap-3 md:auto-rows-[72px] md:grid-cols-12 md:gap-4">
          {ITEMS.map((it) => {
            const visible = cat === "all" || it.cat === cat;
            return (
              <button
                key={it.id}
                data-flip
                data-flip-id={it.id}
                onClick={(e) => openItem(it, e.currentTarget)}
                onMouseEnter={() => setHover(it.id)}
                onMouseLeave={() => setHover((h) => (h === it.id ? null : h))}
                onFocus={() => setHover(it.id)}
                onBlur={() => setHover((h) => (h === it.id ? null : h))}
                className={`group relative overflow-hidden rounded-[22px] bg-char text-left card-shadow outline-none focus-visible:ring-2 focus-visible:ring-crimson ${it.span} ${visible ? "" : "hidden"}`}
                aria-label={`${it.title} — ${it.format}. Open details`}
              >
                <div className="absolute inset-0 transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]">
                  <ItemMedia item={it} animate={hover === it.id} active={!open} />
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0 opacity-80 transition-opacity duration-500 group-hover:opacity-100" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 md:p-5">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[10px] uppercase tracking-[0.18em] text-white/60">{it.format}</p>
                    <p className="truncate text-[15px] font-medium tracking-tight text-white md:text-[17px]">{it.title}</p>
                  </div>
                  <span className="grid h-9 w-9 shrink-0 translate-y-2 place-items-center rounded-full bg-white text-ink opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    <ArrowUpRight size={16} />
                  </span>
                </div>
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/85">Demo edit</span>
              </button>
            );
          })}
        </div>

        <BeforeAfter />
      </div>

      {open && <ShowcaseModal item={open} onClose={close} />}
    </section>
  );
}

function ItemMedia({ item, animate, active = true, label, large = false }: { item: Item; animate: boolean; active?: boolean; label?: string; large?: boolean }) {
  const m = item.media;
  if (!m) return <ArtCanvas kind={item.art} seed={item.seed} animate={animate} label={label} />;
  const body = (() => {
    switch (m.type) {
      case "3d":
        return <Studio3D variant={m.variant} active={active} tag={!large} />;
      case "grade":
        return <GradeCompare src={m.src} poster={m.poster} active={active} large={large} />;
      case "timeline":
        return <EditorTimeline src={m.src} poster={m.poster} strip={m.strip} title={item.title} seed={item.seed} compact={m.compact && !large} active={active} />;
      case "component":
        return m.name === "subscribe" ? <SubscribeOverlay /> : m.name === "endscreen" ? <EndScreen /> : m.name === "alerts" ? <StreamAlerts active={active} /> : <HookVariants />;
      case "short":
        return large ? (
          <div className="absolute inset-y-0 left-1/2 aspect-[9/16] -translate-x-1/2">
            <VerticalShort src={m.src} poster={m.poster} script={m.script} active={active} />
          </div>
        ) : (
          <VerticalShort src={m.src} poster={m.poster} script={m.script} active={active} />
        );
    }
  })();
  return (
    <div className="absolute inset-0" role={label ? "img" : undefined} aria-label={label}>
      {body}
    </div>
  );
}

function ShowcaseModal({ item, onClose }: { item: Item; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    window.__lenis?.stop();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4 });
      gsap.fromTo(panel.current, { y: 60, scale: 0.96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.8, ease: "expo.out" });
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const f = el.querySelectorAll<HTMLElement>("button, a[href], [tabindex]:not([tabindex='-1'])");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
      window.__lenis?.start();
    };
  }, [onClose]);

  return (
    <div ref={ref} className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/50 p-0 backdrop-blur-md sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="sc-modal-title" className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-t-[28px] bg-white sm:rounded-[28px]">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-char sm:aspect-[16/8]">
          <ItemMedia item={item} animate label={`${item.title} demo composition`} large />
          <span className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white backdrop-blur-md">Demo edit</span>
        </div>
        <button data-autofocus onClick={onClose} aria-label="Close details" className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white text-ink shadow-lg transition-transform hover:scale-105">
          <X size={18} />
        </button>
        <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="eyebrow mb-3">{item.format}</p>
            <h3 id="sc-modal-title" className="display text-[clamp(2rem,4vw,3.2rem)]">
              {item.title}
            </h3>
            <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-stone">{item.blurb}</p>
          </div>
          <div>
            <p className="eyebrow mb-3">Craft focus</p>
            <ul className="space-y-2">
              {item.craft.map((c) => (
                <li key={c} className="flex items-center gap-3 border-b border-line pb-2 text-[15px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-crimson" />
                  {c}
                </li>
              ))}
            </ul>
            <button
              onClick={() => {
                onClose();
                setTimeout(() => scrollToHash("#contact"), 50);
              }}
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-char"
            >
              Discuss a project like this <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
