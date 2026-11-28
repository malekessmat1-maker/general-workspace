import Link from "next/link";
import { Clapperboard, ImagePlay, PenLine, Sparkles, UserRound, Wand2 } from "lucide-react";
import type { EpochFeature } from "@/lib/epoch/features";
import { EngineNotice, SoonBadge } from "./EngineNotice";

type Tool = { feature: EpochFeature; href?: string; title: string; text: string; icon: React.ReactNode };

const TOOLS: Tool[] = [
  { feature: "explainer", href: "/motion/explainer", title: "Explainer", text: "Describe a topic. Era writes the script and builds the scenes, then you edit them.", icon: <Clapperboard className="size-5 text-accent-ink" aria-hidden /> },
  { feature: "camera", href: "/motion/photo", title: "Animate a photo", text: "Upload a still and pick a camera move: push in, pan, orbit, a depth move and more.", icon: <ImagePlay className="size-5 text-accent-ink" aria-hidden /> },
  { feature: "sketch", href: "/motion/sketch", title: "Sketch to video", text: "Upload or draw a sketch. Era cleans it up and draws it on, line by line.", icon: <PenLine className="size-5 text-accent-ink" aria-hidden /> },
];

const SOON: Tool[] = [
  { feature: "sketch_footage", href: "/motion/ai?tool=sketch_footage", title: "Sketch to realistic footage", text: "Turn a drawing into AI video that looks filmed.", icon: <Wand2 className="size-5 text-muted" aria-hidden /> },
  { feature: "ai_effects", href: "/motion/ai?tool=ai_effects", title: "AI effects", text: "Generated effects like fire, smoke and transformations on your clips.", icon: <Sparkles className="size-5 text-muted" aria-hidden /> },
  { feature: "ai_characters", href: "/motion/ai?tool=ai_characters", title: "AI characters", text: "Original characters for your videos. Real people only with their own recorded consent.", icon: <UserRound className="size-5 text-muted" aria-hidden /> },
];

/**
 * /motion: the Motion tools switched on for this customer, and the AI video ones: links when premium AI video is on for
 * them (`aiReady`), else "coming soon".
 */
export function MotionHome({ enabled, healthy, aiReady = false }: { enabled: readonly EpochFeature[]; healthy: boolean; aiReady?: boolean }) {
  const tools = TOOLS.filter((t) => enabled.includes(t.feature));
  const soon = SOON.filter((t) => enabled.includes(t.feature));
  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-bg px-4 py-10 text-ink sm:px-8">
      <div className="mx-auto max-w-4xl">
        <p className="t-label text-accent-ink">Motion</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">Make it move</h1>
        <p className="mt-3 max-w-2xl text-muted">
          Explainers from a prompt, photos with camera moves, and sketches drawn on. Everything opens in the motion editor, where you change scenes, moves and effects.
        </p>
        {!healthy && tools.length > 0 && <div className="mt-6"><EngineNotice /></div>}
        {tools.length > 0 && (
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {tools.map((t) => (
              <li key={t.feature}>
                <Link
                  href={t.href!}
                  aria-disabled={!healthy}
                  className="flex h-full min-h-44 flex-col justify-between gap-6 rounded-[var(--radius-lg)] border border-line bg-raised p-5 transition-colors duration-[var(--dur-fast)] hover:border-line-strong"
                >
                  <span className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface">{t.icon}</span>
                  <span>
                    <span className="block font-medium">{t.title}</span>
                    <span className="mt-1 block text-sm text-muted">{t.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {soon.length > 0 && (
          <>
            <h2 className="mt-12 text-sm font-medium text-muted">{aiReady ? "AI video" : "Coming soon"}</h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-3">
              {aiReady && soon.map((t) => (
                <li key={t.feature}>
                  <Link href={t.href!} className="flex h-full min-h-40 flex-col justify-between gap-6 rounded-[var(--radius-lg)] border border-line bg-raised p-5 transition-colors duration-[var(--dur-fast)] hover:border-line-strong">
                    <span className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface">{t.icon}</span>
                    <span>
                      <span className="block font-medium">{t.title}</span>
                      <span className="mt-1 block text-sm text-muted">{t.text}</span>
                    </span>
                  </Link>
                </li>
              ))}
              {!aiReady && soon.map((t) => (
                <li key={t.feature} className="flex h-full min-h-40 flex-col justify-between gap-6 rounded-[var(--radius-lg)] border border-dashed border-line bg-surface p-5">
                  <span className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-xl border border-line">{t.icon}</span>
                    <SoonBadge />
                  </span>
                  <span>
                    <span className="block font-medium text-ink-2">{t.title}</span>
                    <span className="mt-1 block text-sm text-muted">{t.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
