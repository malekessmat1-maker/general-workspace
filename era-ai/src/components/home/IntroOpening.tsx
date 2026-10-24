"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Fast non-blocking opening sequence, once per browser session. Unmounts completely as soon as
 * it finishes (or immediately on client-side navigation / repeat visits) so it never blocks
 * top header buttons or page interactions.
 */
export const INTRO_KEY = "era.intro.v1";
export const INTRO_DONE_EVENT = "era:intro-done";

const preflight = `try{if(sessionStorage.getItem("${INTRO_KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="skip";else document.documentElement.dataset.intro="play"}catch(e){document.documentElement.dataset.intro="skip"}`;

export function introPlaying(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.intro === "play";
}

export function IntroOpening() {
  const root = useRef<HTMLDivElement>(null);
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    let alreadySeen = false;
    try {
      alreadySeen = Boolean(sessionStorage.getItem(INTRO_KEY));
    } catch {
      alreadySeen = true;
    }
    if (alreadySeen || html.dataset.intro === "skip" || html.dataset.intro === "done") {
      html.dataset.intro = "done";
      // eslint-disable-next-line react-hooks/set-state-in-effect -- unmount intro overlay when already played in this session
      setUnmounted(true);
      return;
    }
    html.dataset.intro = "play";
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {}
      html.dataset.intro = "done";
      setUnmounted(true);
      window.dispatchEvent(new Event(INTRO_DONE_EVENT));
    };
    const skip = () => {
      el?.classList.add("intro-skip");
      finish();
    };
    const onEnd = (e: AnimationEvent) => {
      if (e.animationName === "intro-lift") finish();
    };
    el?.addEventListener("animationend", onEnd);
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("pointerdown", skip, { once: true });
    const timer = window.setTimeout(finish, 950);
    return () => {
      el?.removeEventListener("animationend", onEnd);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      window.clearTimeout(timer);
    };
  }, []);

  if (unmounted) return null;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: preflight }} />
      <div ref={root} className="intro-root" aria-hidden>
        <div className="intro-stage">
          <div className="intro-mark-wrap">
            <span className="intro-dot" />
            <span className="intro-ring" />
            <svg viewBox="0 0 32 32" className="intro-mark">
              <rect className="intro-bar intro-bar-1" x="3" y="6" width="23" height="5" rx="1.25" fill="#f4f1ea" />
              <rect className="intro-bar intro-bar-2" x="3" y="13.5" width="15" height="5" rx="1.25" fill="#f4f1ea" />
              <rect className="intro-bar intro-bar-3" x="3" y="21" width="23" height="5" rx="1.25" fill="#f4f1ea" />
              <g className="intro-head">
                <path d="M20.25 1.5h5.5l-2.75 3.25z" fill="#ff5a1f" />
                <rect x="22.25" y="4" width="1.5" height="26.5" rx="0.75" fill="#ff5a1f" />
              </g>
            </svg>
          </div>
          <span className="intro-word">
            {"era".split("").map((c, i) => (
              <span key={i} className="intro-letter" style={{ animationDelay: `${0.15 + i * 0.05}s` }}>
                {c}
              </span>
            ))}
            <span className="intro-ai">AI</span>
          </span>
        </div>
      </div>
    </>
  );
}
