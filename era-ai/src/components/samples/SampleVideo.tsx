"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/cn";

/** Only one sample plays at a time: starting one pauses the others. */
const PLAY_EVENT = "era:sample-play";

/**
 * A muted, looping sample clip. Shows its poster until tapped (so a grid never downloads or plays
 * every clip at once), pauses when another sample starts or it scrolls away, and shows a message
 * if the file can't be played.
 */
export const SampleVideo = forwardRef<HTMLVideoElement, { id: string; label: string; className?: string; fill?: boolean; onTimeUpdate?: () => void }>(function SampleVideo(
  { id, label, className, fill, onTimeUpdate },
  ref,
) {
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  const [failed, setFailed] = useState(false);
  useImperativeHandle(ref, () => video.current!, []);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const onOther = (e: Event) => {
      if ((e as CustomEvent<HTMLVideoElement>).detail !== el) el.pause();
    };
    window.addEventListener(PLAY_EVENT, onOther);
    const io = new IntersectionObserver(([entry]) => !entry.isIntersecting && el.pause(), { threshold: 0 });
    io.observe(el);
    return () => {
      window.removeEventListener(PLAY_EVENT, onOther);
      io.disconnect();
    };
  }, []);

  return (
    <div className={cn("relative overflow-hidden bg-screen", className)}>
      <video
        ref={video}
        src={`/samples/${id}.mp4`}
        poster={`/samples/${id}.jpg`}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        onPlay={(e) => {
          setPaused(false);
          window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: e.currentTarget }));
        }}
        onError={() => setFailed(true)}
        onPause={() => setPaused(true)}
        onTimeUpdate={onTimeUpdate}
        onClick={(e) => (e.currentTarget.paused ? e.currentTarget.play().catch(() => {}) : e.currentTarget.pause())}
        className={cn("block aspect-[9/16] w-full cursor-pointer object-cover", fill && "md:absolute md:inset-0 md:aspect-auto md:h-full")}
      />
      {failed ? (
        <p role="status" className="absolute inset-x-2 bottom-2 rounded-lg bg-black/70 px-3 py-2 text-center text-sm text-white">This clip couldn’t be loaded.</p>
      ) : paused && (
        <button
          type="button"
          onClick={() => video.current?.play().catch(() => {})}
          aria-label={`Play ${label}`}
          className="absolute inset-0 flex items-center justify-center bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--focus)]"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white/90 text-black shadow-lg">
            <Play className="ml-0.5 size-5" fill="currentColor" aria-hidden />
          </span>
        </button>
      )}
    </div>
  );
});
