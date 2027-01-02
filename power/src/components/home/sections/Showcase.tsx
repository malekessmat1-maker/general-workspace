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
import { LoopVideo } from "./media/LoopVideo";
import { RepurposeMap, RetentionReview, ScriptDoc, TitlePackaging, TrialReels } from "./media/StrategyCards";
import { mediaUrl } from "@/lib/media";

export const SHOWCASE_CATEGORIES = [
  { id: "work", label: "Our Work" },
  { id: "strategy", label: "Content Strategy" },
] as const;
type Cat = (typeof SHOWCASE_CATEGORIES)[number]["id"];

interface Item {
  id: string;
  cat: "long" | "short" | "motion" | "blender" | "transformation" | "strategy";
  title: string;
  format: string;
  art: ArtKind;
  seed: number;
  span: string;
  blurb: string;
  craft: string[];
  /** Real footage / real-time 3D in place of the procedural artwork. */
  media?: Media;
  /** Corner badge; real edits are "Spec edit", design work names its craft. */
  badge?: string;
}

type Media =
  | { type: "3d"; variant: StudioVariant }
  | { type: "component"; name: "subscribe" | "endscreen" | "alerts" | "hooks" | "trial" | "script" | "repurpose" | "packaging" | "retention" }
  | { type: "grade"; src: string; poster: string; rawSrc?: string; rawPoster?: string; labels?: [string, string] }
  /** A finished edit: muted loop on the card, the full edit with sound in the modal. */
  | { type: "reel"; src: string; poster: string; full: string; aspect: "16:9" | "9:16"; sound?: boolean }
  | { type: "timeline"; src: string; poster: string; strip: string; compact?: boolean }
  | { type: "short"; src: string; poster: string; script: ShortScript };

const R = (name: string, aspect: "16:9" | "9:16", sound = true) => ({
  type: "reel" as const,
  src: `/media/real/${name}.mp4`,
  poster: `/media/real/${name}.jpg`,
  full: `/media/real/${name}-full.mp4`,
  aspect,
  sound,
});
const RL = (name: string) => ({ type: "reel" as const, src: `/media/real/${name}.mp4`, poster: `/media/real/${name}.jpg`, full: `/media/real/${name}.mp4`, aspect: "16:9" as const, sound: false });

// grid spans tuned to each clip's shape (12-col desktop, 2-col phone). A few cards override the height so the
// desktop grid (dense flow) packs with no gaps — check with a layout pass after adding or moving a card.
const WIDE_BIG = "col-span-2 row-span-3 md:col-span-8 md:row-span-6";
const WIDE = "col-span-2 row-span-3 md:col-span-4 md:row-span-3";
const TALL = "col-span-1 row-span-5 md:col-span-4 md:row-span-7";
const CARD = "col-span-1 row-span-4 md:col-span-4 md:row-span-4";
const CARD_WIDE = "col-span-2 row-span-3 md:col-span-4 md:row-span-4";

const ITEMS: Item[] = [
  { id: "w1", cat: "long", title: "Luxury talking-head edit", format: "16:9 · Long-form", art: "timeline", seed: 7, media: R("iman-luxury", "16:9"), badge: "Spec edit", span: WIDE_BIG, blurb: "An interview cut in the luxury style: a glitch-in opening from an empty room, a slow cinematic grade, orange highlight captions, minimal overlay graphics and a full-screen timeline that tells the story.", craft: ["Glitch-in opening", "Cinematic grade", "Highlight captions", "Type 1 & Type 2 graphics"] },
  { id: "w2", cat: "short", title: "High-retention short", format: "9:16 · Short-form", art: "vertical", seed: 9, media: R("mrbeast-retention", "9:16"), badge: "Spec edit", span: "col-span-1 row-span-5 md:col-span-4 md:row-span-6", blurb: "A visual change every one to two seconds: jump cuts on the pauses, punch-ins, flash and film-burn cutaways to B-roll, bold yellow captions and numbers that animate as they're said.", craft: ["Pattern interrupts", "Flash & film-burn transitions", "Kinetic captions", "Animated numbers"] },
  { id: "w3", cat: "motion", title: "Animated subscribe button", format: "1:1 · Motion graphics", art: "ribbons", seed: 5, media: { type: "component", name: "subscribe" }, badge: "Motion design", span: "col-span-1 row-span-4 md:col-span-4 md:row-span-3", blurb: "The subscribe moment, designed: the button flips, the bell rings and notifications turn on — timed to the line where the viewer is most convinced.", craft: ["Subscribe animations", "Call-to-action timing", "Brand-matched UI motion"] },
  { id: "w4", cat: "blender", title: "Puppeteer — 3D chess film", format: "16:9 · Blender 3D", art: "spheres", seed: 3, media: R("chess-3d", "16:9", false), badge: "3D render", span: WIDE_BIG, blurb: "A short Blender film: pieces falling onto the board, a hand moving the game, and a single red pawn pulled on strings — modelled, lit and animated in 3D.", craft: ["3D modelling", "Studio lighting", "Camera animation", "Storytelling in 3D"] },
  { id: "w8", cat: "long", title: "Financial documentary", format: "16:9 · Long-form", art: "waves", seed: 8, media: R("robert-doc", "16:9"), badge: "Spec edit", span: WIDE_BIG, blurb: "A podcast turned into an editorial documentary: word-by-word captions, labels that follow the props in the guest's hand, a paper-style diagram and documentary B-roll on every idea.", craft: ["Documentary pacing", "Object annotations", "Editorial diagrams", "B-roll research"] },
  { id: "w10", cat: "short", title: "Podcast clip → Short", format: "9:16 · Short-form", art: "vertical", seed: 21, media: R("luke-podcast", "9:16"), badge: "Spec edit", span: TALL, blurb: "A podcast moment cut for Shorts and Reels: editorial captions synced to every word, a checklist on the wall behind him, a film-burn cutaway and a full-screen framework of the idea.", craft: ["Clip selection", "Editorial captions", "Film-burn cutaways", "Type 2 framework"] },
  { id: "w24", cat: "short", title: "Neon podcast story", format: "9:16 · Short-form", art: "vertical", seed: 41, media: R("podcast-neon", "9:16"), badge: "Spec edit", span: TALL, blurb: "A podcast story cut under neon: word-by-word captions, glowing keywords, cut-out props and charts that build with the numbers, a stamped \"my fault\" beat, full-screen explainer cards and sound design on every hit.", craft: ["Synced sound design", "Kinetic keywords", "Animated charts & cards", "Punch-in reframes"] },
  { id: "w25", cat: "short", title: "Masterclass intro — Eric Edmonds", format: "9:16 · Short-form", art: "vertical", seed: 43, media: R("eric-edmonds", "9:16"), badge: "Spec edit", span: TALL, blurb: "A coaching masterclass opener: gold kinetic titles on the key words, line icons that draw themselves, focus-bracket punch-ins, a moody silhouette backdrop and an end card, all timed to sound effects.", craft: ["Gold kinetic type", "Animated icons", "Focus punch-ins", "Sound design"] },
  { id: "w13", cat: "motion", title: "Type 3 hybrid edit", format: "9:16 · Motion graphics", art: "vertical", seed: 31, media: R("luke-type3", "9:16"), badge: "Motion design", span: TALL, blurb: "The speaker's footage moves into a panel while the screen becomes an animated environment — cards, strikes and a checkmark build in sync with every word, then the frame opens back to full screen.", craft: ["Type 3 compositing", "Synced infographics", "Parallax depth", "Seamless transitions"] },
  { id: "w14", cat: "motion", title: "Thumbnail design, animated", format: "16:9 · Motion graphics", art: "poster", seed: 41, media: RL("mg-thumbnail-design"), badge: "Motion design", span: WIDE_BIG, blurb: "A thumbnail built live in the editor — silhouette, growth arrow, money and title type — turned into a motion piece for a video about the process.", craft: ["Thumbnail design", "Screen-recording motion", "Kinetic type"] },
  { id: "w15", cat: "motion", title: "Thumbnail wall", format: "16:9 · Motion graphics", art: "grid", seed: 42, media: RL("mg-thumbnail-wall"), badge: "Motion design", span: WIDE, blurb: "Thumbnails sliding into a wall under soft window light — an opener for a channel breakdown.", craft: ["Layout animation", "Light & shadow", "Openers"] },
  { id: "w16", cat: "motion", title: "3D YouTube homepage", format: "16:9 · Motion graphics", art: "grid", seed: 43, media: RL("mg-youtube-3d"), badge: "Motion design", span: WIDE, blurb: "A YouTube homepage in 3D space, the camera gliding across the grid — the visual for “this is the feed you're competing in”.", craft: ["2.5D camera moves", "UI recreation", "Depth of field"] },
  { id: "w17", cat: "motion", title: "Curiosity gap explainer", format: "16:9 · Motion graphics", art: "poster", seed: 44, media: RL("mg-curiosity-gap"), badge: "Motion design", span: WIDE, blurb: "Thumbnail comparisons into a minimal diagram of the curiosity gap — what you know versus what you want to know.", craft: ["Explainer diagrams", "Thumbnail comparisons", "Minimal type"] },
  { id: "w18", cat: "motion", title: "Story beat with captions", format: "16:9 · Motion graphics", art: "poster", seed: 45, media: RL("mg-click-story"), badge: "Motion design", span: WIDE, blurb: "A thumbnail floating on a dark stage while the narration types in underneath — “getting the click isn't the finish line, it's the beginning.”", craft: ["Narrative pacing", "Caption design", "Stage lighting"] },
  { id: "w9", cat: "motion", title: "Stream alerts & overlay", format: "9:16 · Streamer pack", art: "ribbons", seed: 13, media: { type: "component", name: "alerts" }, badge: "Motion design", span: TALL, blurb: "A streamer pack in the channel's style: follower and subscriber alerts that land with impact over live gameplay — so every stream looks like a production.", craft: ["Stream alerts", "Overlays", "Brand-matched motion"] },
  { id: "w26", cat: "long", title: "Behind the Business — Episode 2", format: "16:9 · Long-form podcast", art: "timeline", seed: 61, media: { type: "reel" as const, src: "/clips/btb-ep2.mp4", poster: "/media/real/btb-ep2.jpg", full: "/clips/btb-ep2-full.mp4", aspect: "16:9" as const, sound: true }, badge: "Podcast edit", span: "col-span-2 row-span-3 md:col-span-4 md:row-span-5", blurb: "A full podcast episode cut for YouTube: a cinematic cold open, kinetic quotes on the key lines, location and guest cards, on-brand explainer graphics on every idea and a deep-red grade that ties the show together.", craft: ["Cold open", "Kinetic quotes", "Guest & location cards", "Explainer graphics"] },
  { id: "w7", cat: "motion", title: "YouTube end screen", format: "16:9 · Motion graphics", art: "poster", seed: 2, media: { type: "component", name: "endscreen" }, badge: "Motion design", span: CARD, blurb: "An end screen that keeps viewers on the channel: \"watch next\" in motion, two suggested videos and a subscribe avatar — the last 20 seconds working for the next video.", craft: ["End screens", "Watch-next design", "Session time"] },
  { id: "w5", cat: "transformation", title: "Raw podcast → documentary", format: "16:9 · Transformation", art: "transform", seed: 6, media: { type: "grade", src: "/media/real/robert-edit.mp4", poster: "/media/real/robert-edit.jpg", rawSrc: "/media/real/robert-raw.mp4", rawPoster: "/media/real/robert-raw.jpg", labels: ["Raw footage", "POWER edit"] }, badge: "Spec edit", span: WIDE_BIG, blurb: "The same seconds of a two-camera podcast, frame-locked: the raw recording on one side, our documentary edit on the other — captions, labels, B-roll and grade.", craft: ["Before / after", "Captions & annotations", "Documentary grade"] },
  { id: "w11", cat: "transformation", title: "Raw clip → finished Short", format: "9:16 · Transformation", art: "vertical", seed: 17, media: { type: "grade", src: "/media/real/luke-edit.mp4", poster: "/media/real/luke-edit.jpg", rawSrc: "/media/real/luke-raw.mp4", rawPoster: "/media/real/luke-raw.jpg", labels: ["Raw", "Edited"] }, badge: "Spec edit", span: TALL, blurb: "A vertical podcast clip as it came off the camera versus the finished Short — push-ins, captions, overlay graphics and grade, frame for frame.", craft: ["Before / after", "Vertical reframing", "Caption systems"] },
  { id: "w6", cat: "strategy", title: "Publishing system", format: "Strategy", art: "grid", seed: 4, badge: "Strategy", span: CARD, blurb: "A content calendar with intent: what to make, when to post it and how each piece feeds the next.", craft: ["Content calendar", "Topic planning", "Repurposing map"] },
  { id: "w12", cat: "strategy", title: "Hook variations", format: "Strategy", art: "poster", seed: 11, media: { type: "component", name: "hooks" }, badge: "Strategy", span: CARD_WIDE, blurb: "Several openings for the same clip, so the strongest first seconds can be tested where the platform allows it.", craft: ["Hook writing", "Variation testing", "Packaging"] },
  { id: "w19", cat: "strategy", title: "Trial Reels testing", format: "Strategy · Instagram", art: "vertical", seed: 51, media: { type: "component", name: "trial" }, badge: "Strategy", span: CARD_WIDE, blurb: "Instagram's Trial Reels show a reel to non-followers first. We cut several versions, run them as trials, and share the winner to your followers — so your main feed only gets proven cuts.", craft: ["Trial Reels", "Variant cutting", "Winner to feed"] },
  { id: "w20", cat: "strategy", title: "Scripting", format: "Strategy · Pre-production", art: "poster", seed: 52, media: { type: "component", name: "script" }, badge: "Strategy", span: CARD_WIDE, blurb: "Hook, beats, payoff and call to action written before anything is filmed — with edit notes in the margin, so the shoot and the edit are planned together.", craft: ["Hook & beat scripting", "Edit notes", "CTA writing"] },
  { id: "w21", cat: "strategy", title: "Repurposing map", format: "Strategy · Distribution", art: "grid", seed: 53, media: { type: "component", name: "repurpose" }, badge: "Strategy", span: CARD_WIDE, blurb: "One long-form video planned into every format it can feed: Shorts, TikToks, Reels, a trailer, clips and a newsletter — scheduled across the week.", craft: ["Clip selection", "Platform formats", "Weekly schedule"] },
  { id: "w22", cat: "strategy", title: "Titles & thumbnails", format: "Strategy · Packaging", art: "poster", seed: 54, media: { type: "component", name: "packaging" }, badge: "Strategy", span: CARD_WIDE, blurb: "Titles and thumbnail concepts written as a pair before the edit, so the video delivers on the promise of the click.", craft: ["Title writing", "Thumbnail concepts", "Click-to-content match"] },
  { id: "w23", cat: "strategy", title: "Retention review", format: "Strategy · Analytics", art: "waves", seed: 55, media: { type: "component", name: "retention" }, badge: "Strategy", span: CARD_WIDE, blurb: "After every upload we read the retention graph, mark where viewers leave, and turn each drop into a rule for the next edit.", craft: ["Retention analysis", "Edit rules", "Weekly reports"] },
];

export function Showcase() {
  const [cat, setCat] = useState<Cat>("work");
  const [open, setOpen] = useState<Item | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const catRef = useRef<Cat>("work");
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
            Real edits cut by POWER. Long-form, Shorts, motion graphics and 3D. The talking-head pieces are spec edits of public interviews and podcasts, made to show the craft; they are not client work. Our client portfolio will be published here.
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
            // "Our Work" is every edit, motion and 3D piece; "Content Strategy" is the strategy cards.
            const visible = cat === "strategy" ? it.cat === "strategy" : it.cat !== "strategy";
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
                    <p className="line-clamp-2 text-[15px] font-medium leading-tight tracking-tight text-white md:line-clamp-none md:truncate md:text-[17px] md:leading-normal">{it.title}</p>
                  </div>
                  <span className="hidden h-9 w-9 shrink-0 translate-y-2 place-items-center rounded-full bg-white text-ink opacity-0 md:grid transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    <ArrowUpRight size={16} />
                  </span>
                </div>
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/85">{it.badge ?? "Demo edit"}</span>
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
        return <GradeCompare src={m.src} poster={m.poster} rawSrc={m.rawSrc} rawPoster={m.rawPoster} labels={m.labels} active={active} large={large} />;
      case "reel":
        return large ? <FullReel m={m} /> : <LoopVideo src={m.src} poster={m.poster} active={active} />;
      case "timeline":
        return <EditorTimeline src={m.src} poster={m.poster} strip={m.strip} title={item.title} seed={item.seed} compact={m.compact && !large} active={active} />;
      case "component":
        switch (m.name) {
          case "subscribe":
            return <SubscribeOverlay />;
          case "endscreen":
            return <EndScreen />;
          case "alerts":
            return <StreamAlerts active={active} />;
          case "trial":
            return <TrialReels />;
          case "script":
            return <ScriptDoc />;
          case "repurpose":
            return <RepurposeMap />;
          case "packaging":
            return <TitlePackaging />;
          case "retention":
            return <RetentionReview />;
          default:
            return <HookVariants />;
        }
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

/** The full edit, with sound and controls — the card only ever plays a muted loop. */
function FullReel({ m }: { m: Extract<Media, { type: "reel" }> }) {
  return (
    <div className="absolute inset-0 bg-black">
      <video
        src={mediaUrl(m.full)}
        poster={m.poster}
        controls
        autoPlay
        playsInline
        loop={!m.sound}
        muted={!m.sound}
        preload="metadata"
        className={m.aspect === "9:16" ? "absolute inset-y-0 left-1/2 h-full -translate-x-1/2 object-contain" : "absolute inset-0 h-full w-full object-contain"}
      />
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
          <span className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white backdrop-blur-md">{item.badge ?? "Demo edit"}</span>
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
