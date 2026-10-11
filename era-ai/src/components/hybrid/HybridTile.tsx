"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { type HybridSample, footage } from "@/content/hybrid";
import { cn } from "@/lib/cn";
import { FxLayer, splitAnim, splitSlots, transitionClip } from "./fx";

/**
 * A hybrid motion sample: real footage with an original motion layer on top.
 * Shows a still until hovered (desktop), focused (keyboard) or tapped (touch),
 * then plays the footage and the graphics together.
 */
export function HybridTile({ sample, className, label = true }: { sample: HybridSample; className?: string; label?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const clips = sample.clips.map((k) => footage[k]);
  const main = clips[0];

  useEffect(() => {
    const videos = root.current?.querySelectorAll("video");
    videos?.forEach((v) => {
      if (playing) {
        if (v.networkState === HTMLMediaElement.NETWORK_EMPTY) v.load();
        v.currentTime = 0;
        v.play().catch(() => {});
      } else v.pause();
    });
  }, [playing]);

  const video = (clip: (typeof clips)[number], cls = "absolute inset-0", style?: React.CSSProperties) => (
    <video key={clip.id + cls} muted loop playsInline preload="none" poster={clip.poster} aria-hidden className={cn(cls, "size-full object-cover")} style={style}>
      {playing && (
        <>
          <source src={clip.src.replace(/\.mp4$/, ".webm")} type="video/webm" />
          <source src={clip.src} type="video/mp4" />
        </>
      )}
    </video>
  );

  let media;
  if (sample.fx === "split") {
    const slots = splitSlots[sample.variant] ?? splitSlots.halves;
    media = clips.map((clip, i) => (
      <div key={i} className={cn("absolute overflow-hidden", slots[i])} style={i > 0 && splitAnim[sample.variant] ? { animation: `${splitAnim[sample.variant]} 5s cubic-bezier(.7,0,.2,1) infinite both` } : undefined}>
        {video(clip)}
      </div>
    ));
  } else if (sample.fx === "transition" && clips[1]) {
    media = (
      <>
        {video(main)}
        <div className="absolute inset-0" style={{ animation: `${transitionClip[sample.variant] ?? "ms-tr-iris"} 4s cubic-bezier(.7,0,.2,1) infinite both` }}>{video(clips[1])}</div>
      </>
    );
  } else media = video(main);

  return (
    <div
      ref={root}
      tabIndex={0}
      role="group"
      aria-label={`${sample.name} — hover or tap to play`}
      data-play={playing}
      onPointerEnter={(e) => e.pointerType === "mouse" && setPlaying(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setPlaying(false)}
      onClick={(e) => {
        if ((e.nativeEvent as PointerEvent).pointerType !== "mouse") setPlaying((p) => !p);
      }}
      onFocus={() => setPlaying(true)}
      onBlur={() => setPlaying(false)}
      className={cn("hx group relative isolate aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-[var(--radius-md)] bg-black [container-type:size] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]", className)}
    >
      {media}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.15),transparent_35%,transparent_65%,rgba(0,0,0,.35))]" />
      <div className="pointer-events-none absolute inset-0">
        <FxLayer s={sample} free={main.free} />
      </div>
      {label && (
        <span className={cn("pointer-events-none absolute bottom-[3%] right-[3%] flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[10px] font-medium text-white backdrop-blur transition-opacity", playing && "opacity-0")}>
          <Play className="size-3 fill-current" aria-hidden /> Play
        </span>
      )}
    </div>
  );
}
