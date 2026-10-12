"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CaptionPreview, type CaptionLook } from "@/components/previews/CaptionPreview";
import type { MotionTypeId } from "@/content/motion";
import { PODCAST_DURATION, type PodcastEventId, podcastEvents, podcastWords } from "@/content/podcastDemo";
import { mediaClips } from "@/content/stock";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";

export type PodcastHandle = { toggle: () => void; seek: (t: number) => void };

/**
 * The studio podcast edit: licensed footage (cut into four shots in the file)
 * with captions and graphics drawn live from the shared timeline. Everything is
 * driven by the video's own clock, so overlays, captions and the edit plan stay
 * frame-accurate. Muted; pauses off-screen; under reduced motion it waits on a
 * finished frame until the viewer presses play.
 */
export const PodcastComposition = forwardRef<
  PodcastHandle,
  {
    captions: CaptionLook;
    types: readonly MotionTypeId[];
    onTime?: (t: number) => void;
    onPlayingChange?: (playing: boolean) => void;
    /** Small library card: no autoplay until `active`. */
    active?: boolean;
    className?: string;
  }
>(function PodcastComposition({ captions, types, onTime, onPlayingChange, active = true, className }, handle) {
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInViewport(box, "0px");
  const reduced = usePrefersReducedMotion();
  const [time, setTime] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Reduced motion: hold a finished frame (6 s, several layers visible) until the viewer chooses to play.
  const autoplay = active && inView && !reduced && !userPaused;
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (autoplay) v.play().catch(() => {});
    else if (!userPaused && reduced && v.currentTime === 0) v.currentTime = 6;
    if (!autoplay && (!inView || !active)) v.pause();
  }, [autoplay, inView, active, reduced, userPaused]);

  // Follow the video clock while it plays.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let raf = 0;
    const loop = () => {
      setTime(v.currentTime);
      onTime?.(v.currentTime);
      if (!v.paused) raf = requestAnimationFrame(loop);
    };
    const onPlay = () => { setPlaying(true); onPlayingChange?.(true); raf = requestAnimationFrame(loop); };
    const onPause = () => { setPlaying(false); onPlayingChange?.(false); cancelAnimationFrame(raf); loop(); };
    const onSeeked = () => loop();
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("seeked", onSeeked);
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("seeked", onSeeked);
    };
  }, [onTime, onPlayingChange]);

  const toggle = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      setUserPaused(false);
      v.play().catch(() => {});
    } else {
      setUserPaused(true);
      v.pause();
    }
  }, []);
  useImperativeHandle(handle, () => ({
    toggle,
    seek: (t: number) => {
      if (video.current) video.current.currentTime = t;
    },
  }), [toggle]);

  const on = (id: PodcastEventId) => {
    const e = podcastEvents.find((x) => x.id === id)!;
    return (e.type === "base" || types.includes(e.type)) && time >= e.at && time < e.until;
  };
  const stat = podcastEvents.find((e) => e.id === "stat")!;
  const count = Math.round(312 * Math.min(1, Math.max(0, (time - stat.at) / 0.8)));

  return (
    <div ref={box} className={cn("relative isolate aspect-[9/16] overflow-hidden rounded-[var(--radius-md)] bg-screen text-white [container-type:inline-size]", className)}>
      <video
        ref={video}
        poster={mediaClips.podcastEdit.poster}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="Podcast clip, muted: a host talks in a studio, cut across three camera angles"
        className="absolute inset-0 -z-10 size-full object-cover"
      >
        <source src={mediaClips.podcastEdit.src.replace(/\.mp4$/, ".webm")} type="video/webm" />
        <source src={mediaClips.podcastEdit.src} type="video/mp4" />
      </video>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0%,transparent_22%,transparent_58%,rgba(0,0,0,0.55)_100%)]" />

      <div aria-hidden className="pointer-events-none absolute inset-0">
        {on("badge") && (
          <span className="ov-in absolute left-[6%] top-[5%] flex items-center gap-[1.6cqw] rounded-full bg-[rgba(16,19,17,0.72)] px-[3cqw] py-[1.6cqw] font-mono text-[3cqw] uppercase tracking-[0.08em] backdrop-blur-sm">
            <span className="size-[1.8cqw] rounded-full bg-champagne" />
            Ep. 42 · The Long Game
          </span>
        )}
        {on("lower-third") && (
          <div className="ov-slide absolute bottom-[36%] left-[6%] w-[66%]">
            <div className="h-[0.8cqw] w-[22%] bg-champagne" />
            <div className="bg-ivory px-[4cqw] py-[2.6cqw] text-charcoal">
              <p className="text-[5.6cqw] font-semibold leading-none tracking-[-0.02em]">Jordan Ellis</p>
              <p className="mt-[1.4cqw] font-mono text-[2.8cqw] uppercase tracking-[0.1em] text-charcoal/65">Producer · 312 episodes</p>
            </div>
          </div>
        )}
        {on("tracked") && (
          <div className="ov-in absolute right-[8%] top-[22%] flex items-center gap-[1.6cqw]" style={{ animation: "ov-in 380ms var(--ease-out-expo) both, mo-track-soft 2s ease-in-out infinite" }}>
            <span className="h-px w-[10cqw] bg-ivory/80" />
            <span className="rounded-[1cqw] bg-forest px-[2.4cqw] py-[1.4cqw] text-[3.2cqw] font-medium">on air</span>
          </div>
        )}
        {on("sticker") && (
          <span className="ov-pop absolute left-[7%] top-[16%] rotate-[-4deg] rounded-[1.4cqw] bg-champagne px-[3cqw] py-[1.8cqw] font-condensed text-[9cqw] uppercase leading-none text-charcoal shadow-[0.7cqw_0.9cqw_0_rgba(0,0,0,0.5)]">
            Consistency
          </span>
        )}
        {on("insert") && (
          <div className="ov-in absolute right-[6%] top-[38%] w-[36%] rounded-[3cqw] border-[0.9cqw] border-[#0d0f0d] bg-ivory p-[2.2cqw] text-charcoal shadow-[0_3cqw_7cqw_rgba(0,0,0,0.5)]">
            <p className="font-mono text-[2.4cqw] uppercase tracking-[0.08em] text-charcoal/60">Now playing</p>
            <p className="mt-[1cqw] text-[3.6cqw] font-semibold leading-tight">Ep. 312 — The long game</p>
            <div className="mt-[2cqw] h-[1cqw] overflow-hidden rounded-full bg-charcoal/15">
              <span className="block h-full w-[64%] rounded-full bg-forest" />
            </div>
          </div>
        )}
        {on("stat") && (
          <div className="ov-in absolute inset-x-[7%] top-[30%] rounded-[2.4cqw] bg-[rgba(16,19,17,0.84)] px-[5cqw] py-[4cqw] backdrop-blur-sm">
            <p className="font-sans text-[17cqw] font-semibold leading-none tracking-[-0.05em] tabular-nums text-champagne">{count}</p>
            <p className="mt-[1.6cqw] text-[3.8cqw] text-ivory/80">episodes before anything took off</p>
            <div className="mt-[3cqw] flex h-[10cqw] items-end gap-[1.4cqw]">
              {[0.2, 0.28, 0.24, 0.35, 0.3, 0.45, 0.4, 0.6, 1].map((h, i) => (
                <span key={i} className="flex-1 rounded-t-[0.6cqw] bg-ivory/25 last:bg-champagne" style={{ height: `${Math.min(1, Math.max(0.08, (time - stat.at) / 0.8)) * h * 100}%` }} />
              ))}
            </div>
          </div>
        )}
        {on("cta") && (
          <span className="ov-pop absolute bottom-[36%] left-1/2 flex -translate-x-1/2 items-center gap-[1.4cqw] whitespace-nowrap rounded-full bg-ivory px-[4cqw] py-[2.2cqw] text-[3.8cqw] font-semibold text-charcoal">
            Full episode <ArrowUpRight className="size-[4cqw]" />
          </span>
        )}
      </div>

      {time >= podcastWords[0].at && (
        <CaptionPreview look={captions} timeline={podcastWords} time={time} paused={!playing} />
      )}

      {/* Time bar */}
      <div aria-hidden className="absolute inset-x-[6%] bottom-[4%] h-[0.6cqw] overflow-hidden rounded-full bg-white/20">
        <span className="block h-full bg-champagne" style={{ width: `${(time / PODCAST_DURATION) * 100}%` }} />
      </div>
    </div>
  );
});
