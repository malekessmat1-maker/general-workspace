"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { SmoothScroll } from "@/components/SmoothScroll";
import { releaseIntroGate } from "@/lib/introGate";

const Intro = dynamic(() => import("@/components/intro/Intro").then((m) => m.Intro), { ssr: false });

type Phase = "boot" | "intro" | "materializing" | "done";
const SEEN_KEY = "power-intro-seen";

export function HomeExperience({ children }: { children?: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("boot");
  const [direct, setDirect] = useState(false);
  const [introKey, setIntroKey] = useState(0);

  // Decide whether to run the cinematic opening.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    const forced = new URLSearchParams(location.search).has("intro");
    if (!forced && (reduced || location.hash || seen)) {
      setDirect(true);
      setPhase("done");
    } else {
      setPhase("intro");
    }
  }, []);

  // Lock scrolling at the top while the camera is in charge.
  useEffect(() => {
    const locked = phase === "intro" || phase === "materializing";
    if (locked) {
      history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
      document.body.classList.add("intro-lock");
      window.__lenis?.stop();
    } else {
      document.body.classList.remove("intro-lock");
      window.__lenis?.start();
    }
  }, [phase]);

  useEffect(() => {
    if (phase === "done") releaseIntroGate();
  }, [phase]);

  const finish = useCallback(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    setPhase("done");
  }, []);

  const replay = useCallback(() => {
    window.__lenis?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
    setDirect(false);
    setIntroKey((k) => k + 1);
    setPhase("intro");
  }, []);

  const unavailable = useCallback(() => {
    setDirect(true);
    setPhase("done");
  }, []);

  const revealed = phase === "materializing" || phase === "done";

  return (
    <>
      <SmoothScroll />
      {phase === "boot" && <div className="boot-veil" aria-hidden="true" />}
      {phase === "intro" || phase === "materializing" ? (
        <Intro key={introKey} onMaterialize={() => setPhase("materializing")} onComplete={finish} onUnavailable={unavailable} />
      ) : null}
      <Nav revealed={revealed} />
      <main id="content">
        <Hero revealed={revealed} cardsVisible={phase === "done"} direct={direct} onReplay={replay} />
        {children}
      </main>
    </>
  );
}
