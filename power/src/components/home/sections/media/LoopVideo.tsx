"use client";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useReducedMotion } from "../hooks";
import { afterIntro } from "@/lib/introGate";
import { mediaUrl } from "@/lib/media";

/**
 * Muted, looping demo footage that never costs anything off-screen:
 * the file is only attached when the card comes near the viewport, it plays only while
 * visible (and `active`), and reduced-motion visitors get the still poster.
 */
export function LoopVideo({
  src,
  poster,
  active = true,
  className = "",
  style,
  videoRef,
  onPlayingChange,
}: {
  src: string;
  poster: string;
  active?: boolean;
  className?: string;
  style?: CSSProperties;
  videoRef?: RefObject<HTMLVideoElement | null>;
  onPlayingChange?: (playing: boolean) => void;
}) {
  const own = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? own;
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nearIo = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    const visIo = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.15 });
    visIo.observe(el);
    const stop = afterIntro(() => nearIo.observe(el));
    return () => {
      stop();
      nearIo.disconnect();
      visIo.disconnect();
    };
  }, [ref]);

  // sources are attached lazily, so the element has to be told to pick one up
  useEffect(() => {
    if (near) ref.current?.load();
  }, [ref, near]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !near) return;
    if (visible && active && !reduced) {
      v.play().catch(() => {
        /* autoplay refused (e.g. low-power mode) — the poster stays */
      });
    } else {
      v.pause();
    }
  }, [ref, near, visible, active, reduced]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !onPlayingChange) return;
    const on = () => onPlayingChange(true);
    const off = () => onPlayingChange(false);
    v.addEventListener("playing", on);
    v.addEventListener("pause", off);
    return () => {
      v.removeEventListener("playing", on);
      v.removeEventListener("pause", off);
    };
  }, [ref, onPlayingChange]);

  return (
    <video
      ref={ref}
      poster={poster}
      muted
      loop
      playsInline
      preload={near ? "auto" : "none"}
      disablePictureInPicture
      aria-hidden="true"
      tabIndex={-1}
      className={`pointer-events-none block h-full w-full object-cover ${className}`}
      style={style}
    >
      {near && <VideoSources src={src} />}
    </video>
  );
}

/** H.264 for Safari and hardware decoding everywhere, VP9 WebM for browsers without H.264. */
export function VideoSources({ src }: { src: string }) {
  return (
    <>
      <source src={mediaUrl(src)} type="video/mp4" />
      <source src={mediaUrl(src.replace(/\.mp4$/, ".webm"))} type="video/webm" />
    </>
  );
}

/** Calls `tick(currentTime, duration)` every animation frame while the video is playing (and once on seek/load). */
export function useVideoClock(videoRef: RefObject<HTMLVideoElement | null>, tick: (t: number, d: number) => void) {
  const cb = useRef(tick);
  cb.current = tick;
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let raf = 0;
    const once = () => {
      try {
        cb.current(v.currentTime || 0, v.duration || 1);
      } catch {
        /* decorative overlay — never break the page */
      }
    };
    const loop = () => {
      once();
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      once();
    };
    v.addEventListener("playing", start);
    v.addEventListener("pause", stop);
    v.addEventListener("seeked", once);
    v.addEventListener("loadedmetadata", once);
    once();
    if (!v.paused) start();
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener("playing", start);
      v.removeEventListener("pause", stop);
      v.removeEventListener("seeked", once);
      v.removeEventListener("loadedmetadata", once);
    };
  }, [videoRef]);
}

export function timecode(t: number, fps = 24) {
  const s = Math.floor(t);
  const f = Math.floor((t - s) * fps);
  return `00:00:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

/** Deterministic pseudo-random generator for decorative detail (waveforms etc.). */
export function seeded(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
