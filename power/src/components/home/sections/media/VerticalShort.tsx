"use client";
import { useMemo, useRef, useState } from "react";
import { Bookmark, Heart, MessageCircle, Send } from "lucide-react";
import { LoopVideo, useVideoClock } from "./LoopVideo";

export interface ShortScript {
  /** Optional live caption line (words revealed in groups of `group`); omit when captions are burned into the edit. */
  text?: string;
  /** Vertical position of the chin as a fraction of the 9:16 frame — live captions sit just below it. */
  chin?: number;
  part: number;
  parts: number;
  group?: number;
}

/**
 * A finished vertical short on real footage: series progress, kinetic captions under the chin
 * (timed to the clip's own clock), and a minimal platform-style rail — no fake view counts.
 */
export function VerticalShort({ src, poster, script, active = true }: { src: string; poster: string; script: ShortScript; active?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const words = useMemo(() => (script.text ? script.text.split(/\s+/) : []), [script.text]);
  const size = script.group ?? 3;
  const [cursor, setCursor] = useState(0);
  const last = useRef(-1);

  useVideoClock(video, (t, d) => {
    const dur = d || 7.4;
    const p = Math.min(0.9999, t / dur);
    if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    // leave a short beat at the end of the loop without captions
    const w = words.length ? Math.floor((t / (dur * 0.94)) * words.length) : -1;
    const next = w < 0 || w >= words.length ? -1 : w;
    if (next !== last.current) {
      last.current = next;
      setCursor(next);
    }
  });

  const groupStart = cursor < 0 ? -1 : Math.floor(cursor / size) * size;
  const group = groupStart < 0 ? [] : words.slice(groupStart, groupStart + size);
  // video is object-cover in a box of unknown aspect: map the chin line into container space
  const frameH = "max(100cqh, calc(100cqw * 16 / 9))";

  return (
    <div className="absolute inset-0 overflow-hidden bg-black" style={{ containerType: "size" }}>
      <LoopVideo videoRef={video} src={src} poster={poster} active={active} style={{ filter: "contrast(1.08) saturate(1.12)" }} />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.35),rgba(0,0,0,0)_18%,rgba(0,0,0,0)_70%,rgba(0,0,0,0.45))]" />

      {/* series progress */}
      <div className="absolute inset-x-2 top-[6px] flex gap-1">
        {Array.from({ length: script.parts }).map((_, i) => (
          <span key={i} className="relative h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/30">
            {i < script.part - 1 && <span className="absolute inset-0 bg-white" />}
            {i === script.part - 1 && <span ref={bar} className="absolute inset-0 origin-left bg-white" style={{ transform: "scaleX(0)" }} />}
          </span>
        ))}
      </div>
      <span className="absolute right-3 top-4 hidden rounded-full bg-black/40 md:block px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/90">
        Part {script.part}/{script.parts}
      </span>

      {/* kinetic captions, under the chin */}
      <div className="pointer-events-none absolute inset-x-[7%] flex justify-center" style={{ top: `calc(50% + ${((script.chin ?? 0.5) - 0.5).toFixed(3)} * ${frameH})` }}>
        {group.length > 0 && (
          <p key={groupStart} className="animate-[cap-pop_0.22s_cubic-bezier(0.34,1.56,0.64,1)] text-center font-extrabold uppercase leading-[1.05] tracking-[-0.01em] text-white [text-shadow:0_2px_0_rgba(0,0,0,0.55),0_0_18px_rgba(0,0,0,0.45)]" style={{ fontSize: "max(13px, 7.4cqw)" }}>
            {group.map((wd, i) => {
              const on = groupStart + i === cursor;
              const said = groupStart + i <= cursor;
              return (
                <span key={i} className={`mx-[0.12em] inline-block rounded-[0.18em] px-[0.14em] transition-colors duration-100 ${on ? "bg-crimson text-white" : said ? "text-white" : "text-white/55"}`}>
                  {wd}
                </span>
              );
            })}
          </p>
        )}
      </div>

      {/* platform-style rail */}
      <div className="absolute right-2.5 top-[48%] flex flex-col items-center gap-3.5 text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)] max-md:hidden">
        <Heart size={20} strokeWidth={2} />
        <MessageCircle size={20} strokeWidth={2} />
        <Bookmark size={20} strokeWidth={2} />
        <Send size={20} strokeWidth={2} />
      </div>
    </div>
  );
}
