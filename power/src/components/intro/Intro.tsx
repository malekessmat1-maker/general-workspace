"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { prepareArtworkFonts } from "@/lib/artwork";
import { Logo, LogoMark } from "@/components/ui/Logo";
import type { IntroSceneHandle, Quality } from "./IntroScene";

const IntroScene = dynamic(() => import("./IntroScene"), { ssr: false });

interface Props {
  onMaterialize: () => void;
  onComplete: () => void;
  onUnavailable: () => void;
}

function detectQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const cores = nav.hardwareConcurrency ?? 8;
  const mem = nav.deviceMemory ?? 8;
  if (mem <= 4 || cores <= 4 || (coarse && cores <= 6)) return "low";
  return "high";
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Full-screen opening scene: the POWER glass folder. */
export function Intro({ onMaterialize, onComplete, onUnavailable }: Props) {
  const handle = useRef<IntroSceneHandle>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [quality, setQuality] = useState<Quality>("high");
  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [stage, setStage] = useState<"idle" | "playing" | "materialized">("idle");

  useEffect(() => {
    if (!webglAvailable()) {
      onUnavailable();
      return;
    }
    setQuality(detectQuality());
    let alive = true;
    prepareArtworkFonts().then(() => alive && setFontsReady(true));
    // If the 3D scene fails to come up in a reasonable time, never trap the visitor.
    const bail = window.setTimeout(() => {
      if (alive && !readyRef.current) onUnavailable();
    }, 12000);
    return () => {
      alive = false;
      window.clearTimeout(bail);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const readyRef = useRef(false);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (cursor.current) cursor.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") handle.current?.skip();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <div
      className="fixed inset-0 z-[70]"
      style={{ cursor: hovered ? "none" : "default", pointerEvents: stage === "materialized" ? "none" : "auto" }}
      aria-label="POWER opening scene"
      role="region"
    >
      {fontsReady && (
        <IntroScene
          quality={quality}
          handleRef={handle}
          onReady={() => {
            readyRef.current = true;
            requestAnimationFrame(() => setReady(true));
          }}
          onHover={setHovered}
          onOpen={() => {
            setHovered(false);
            setStage("playing");
          }}
          onMaterialize={() => {
            setStage("materialized");
            onMaterialize();
          }}
          onComplete={onComplete}
        />
      )}

      {/* Loading veil */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-paper transition-opacity duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${ready ? "opacity-0" : "opacity-100"}`}
        aria-hidden={ready}
      >
        <div className="flex flex-col items-center gap-4">
          <LogoMark className="h-10 w-10 animate-[pulse-dot_1.6s_ease-in-out_infinite]" color="#0B0B0D" />
          <span className="eyebrow">Loading scene</span>
        </div>
      </div>

      {/* Minimal chrome — laid out exactly like the site's navigation, so the logo doesn't move when the page appears */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 px-3 pt-3 transition-opacity duration-700 sm:px-6 sm:pt-5 ${ready && stage === "idle" ? "opacity-100" : "opacity-0"}`}
      >
        <div className="mx-auto flex h-[60px] max-w-[1320px] items-center justify-between pl-4 pr-2 sm:h-[64px] sm:pl-5">
          <Logo />
          <span className="eyebrow hidden pr-3 sm:block">Content production studio</span>
        </div>
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 pb-8 transition-all duration-700 sm:pb-10 ${ready && stage === "idle" ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
      >
        <button
          type="button"
          onClick={() => handle.current?.play()}
          className="group inline-flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 text-[13px] font-medium text-ink shadow-[0_10px_30px_-12px_rgba(11,11,13,0.35)] transition hover:shadow-[0_14px_34px_-12px_rgba(11,11,13,0.45)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-crimson text-white">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <span className="hidden sm:inline">Click the folder to open</span>
            <span className="sm:hidden">Tap the folder to open</span>
          </span>
        </button>
        <span className="eyebrow hidden sm:block">Drag to inspect · Esc to skip</span>
      </div>

      <button
        type="button"
        onClick={() => handle.current?.skip()}
        className={`absolute right-3 top-[18px] rounded-full px-4 py-2 text-[12px] font-medium text-stone sm:bottom-9 sm:right-8 sm:top-auto transition hover:bg-white hover:text-ink ${ready && stage !== "materialized" ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        Skip intro
      </button>

      {/* Custom cursor communicates "open" */}
      <div
        ref={cursor}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-10 hidden md:block"
        style={{ willChange: "transform" }}
      >
        <div
          className={`-translate-x-1/2 -translate-y-1/2 rounded-full bg-ink text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${hovered ? "flex h-20 w-20 scale-100 items-center justify-center opacity-100" : "flex h-20 w-20 scale-0 items-center justify-center opacity-0"}`}
        >
          Open
        </div>
      </div>
    </div>
  );
}
