"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { CaptionTemplate, TemplateSample } from "@/content/captions";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";
import { CaptionPreview, type CaptionLook } from "./CaptionPreview";

/**
 * A caption template's full sample edit (16:9), played as supplied. Downloads only near the
 * viewport, loops muted while `playing`, and rests on its poster when paused or under reduced
 * motion — unless the viewer turned the sound on, which is a deliberate request to play.
 * Key it by `sample.src` when the sample changes.
 */
export function SampleVideo({
  sample,
  playing = true,
  sound = false,
  decorative = false,
  className,
}: {
  sample: TemplateSample;
  playing?: boolean;
  sound?: boolean;
  /** Inside a labelled tile the video is decoration; elsewhere it is described by its alt text. */
  decorative?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInViewport(ref, "200px");
  const reduced = usePrefersReducedMotion();
  const play = inView && playing && (!reduced || sound);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = !sound;
    if (inView && v.networkState === HTMLMediaElement.NETWORK_EMPTY) v.load();
    if (play) v.play().catch(() => {});
    else v.pause();
  }, [play, inView, sound]);

  return (
    <video
      ref={ref}
      poster={sample.poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : sample.alt}
      className={cn("absolute inset-0 size-full object-cover", className)}
    >
      {/* The supplied MP4 first; the WebM is only for browsers without H.264. */}
      {inView && (
        <>
          <source src={sample.src} type="video/mp4" />
          <source src={sample.src.replace(/\.mp4$/, ".webm")} type="video/webm" />
        </>
      )}
    </video>
  );
}

type View = "sample" | "yours";

const tones = {
  site: {
    switch: "border-line-strong",
    on: "bg-ink text-bg",
    off: "text-ink-2 hover:text-ink",
    frame: "rounded-[var(--radius-md)]",
    note: "text-muted",
  },
  dark: {
    switch: "border-white/15",
    on: "bg-white text-black",
    off: "text-white/65 hover:text-white",
    frame: "rounded-2xl border border-white/10",
    note: "text-white/45",
  },
} as const;

const chip = "absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-white";

/**
 * For a caption template: a switch between its full sample edit and the viewer's own version — the
 * same shot and the same face, with their colours, animation and speed drawn live over it. It opens
 * on the sample whenever a template is picked and flips to "Your version" as soon as anything in
 * `editKey` changes, so an edit is never hidden behind the sample. Plain looks render `children`.
 */
export function TemplateViews({
  template,
  name,
  look,
  editKey,
  tone = "site",
  className,
  children,
}: {
  template?: CaptionTemplate;
  /** The look's name; a new name means a new pick. */
  name: string;
  /** What "Your version" draws. */
  look: CaptionLook;
  /** Changes whenever a setting the viewer can edit changes. */
  editKey: string;
  tone?: keyof typeof tones;
  className?: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<{ name: string; editKey: string; view: View }>({ name, editKey, view: "sample" });
  if (state.name !== name) setState({ name, editKey, view: "sample" });
  else if (state.editKey !== editKey) setState({ name, editKey, view: "yours" });
  const [sound, setSound] = useState(false);

  if (!template) return <div className={className}>{children}</div>;
  const t = tones[tone];
  const view = state.name === name ? state.view : "sample";
  const show = (v: View) => setState((s) => ({ ...s, view: v }));

  return (
    <div className={className}>
      <div role="group" aria-label={`${name} preview`} className={cn("mb-3 inline-flex rounded-full border p-0.5", t.switch)}>
        {(
          [
            ["sample", "Sample edit"],
            ["yours", "Your version"],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => show(v)} className={cn("h-8 rounded-full px-3.5 text-sm transition-colors", view === v ? t.on : t.off)}>
            {label}
          </button>
        ))}
      </div>
      <div className={cn("relative aspect-video overflow-hidden bg-black", t.frame)}>
        {view === "sample" ? (
          <>
            <SampleVideo key={template.sample.src} sample={template.sample} sound={sound} />
            <span className={chip}>
              <span className="size-1.5 rounded-full bg-[#ff3b30]" aria-hidden />
              {name} · sample edit
            </span>
            <button
              type="button"
              onClick={() => setSound((s) => !s)}
              aria-pressed={sound}
              aria-label={sound ? "Mute the sample edit" : "Play the sample edit with sound"}
              className="absolute bottom-3 right-3 flex size-9 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
            >
              {sound ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
            </button>
          </>
        ) : (
          <>
            <Image src={template.sample.shot} alt="" fill sizes="(max-width: 1024px) 100vw, 480px" className="object-cover" />
            <CaptionPreview look={look} />
            <span className={chip}>{name} · your version</span>
          </>
        )}
      </div>
      <p className={cn("mt-2 text-xs", t.note)}>
        {view === "sample" ? "The template’s own sample edit, as made. Change its colours, animation or speed to see your version." : "Your colours, animation and speed, on the same shot."}
      </p>
    </div>
  );
}
