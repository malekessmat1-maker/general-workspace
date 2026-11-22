"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

/**
 * The homepage prompt box. Its code (uploads, the style picker, the assistant) is the heaviest part of the homepage
 * and sits below the opener, so it loads when its section comes near the screen or the visitor first interacts,
 * never with the first screen. The placeholder keeps the same height, so nothing shifts when it arrives.
 */
const Composer = dynamic(() => import("@/components/create/Composer").then((m) => m.Composer), {
  ssr: false,
  loading: () => <Placeholder />,
});

function Placeholder() {
  return <div aria-hidden className="h-[132px] rounded-[24px] border border-white/10 bg-white/[0.03]" />;
}

export function HeroComposer({ studio }: { studio: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const events = ["pointerdown", "touchstart", "keydown", "focusin"] as const;
    const go = () => setLoad(true);
    // Arriving on /#create (the hero's "Start creating"), load straight away.
    if (window.location.hash === "#create") queueMicrotask(go);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && go(), { rootMargin: "300px 0px" });
    io.observe(el);
    events.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    window.addEventListener("hashchange", go);
    return () => {
      io.disconnect();
      events.forEach((e) => window.removeEventListener(e, go));
      window.removeEventListener("hashchange", go);
    };
  }, []);
  return <div ref={ref}>{load ? <Composer variant="hero" studio={studio} /> : <Placeholder />}</div>;
}
