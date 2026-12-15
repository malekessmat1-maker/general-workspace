"use client";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "../hooks";
import { afterIntro } from "@/lib/introGate";
import type { StudioVariant } from "./Studio3DScene";

const Scene = dynamic(() => import("./Studio3DScene"), { ssr: false });

class Quiet extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    /* a decorative 3D preview must never take the page down */
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Live 3D only where it is cheap: a desktop-class device with a real GPU budget. Others get the rendered still. */
function canRenderLive() {
  if (new URLSearchParams(location.search).has("live3d")) return webgl(); // QA override
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (coarse || (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4) return false;
  return webgl();
}

function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const STILL: Record<StudioVariant, string> = { intro: "/media/studio-intro.jpg", "intro-dark": "/media/studio-intro-dark.jpg" };

const BACKDROP: Record<StudioVariant, string> = {
  // identical to the scene's seamless backdrop, so the still can letterbox invisibly on any card shape
  intro: "#e8e7e3",
  "intro-dark": "#0b0b0d",
};

/** Real-time 3D studio render. Mounted only near the viewport; renders frames only while visible. */
export function Studio3D({ variant, active = true, tag = true }: { variant: StudioVariant; active?: boolean; tag?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    setLive(canRenderLive());
    const el = ref.current;
    if (!el) return;
    const a = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "500px 0px" });
    const b = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    b.observe(el);
    const stop = afterIntro(() => a.observe(el));
    return () => {
      stop();
      a.disconnect();
      b.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className="absolute inset-0" style={{ background: BACKDROP[variant] }}>
      {/* rendered still: shown on phones / low-power devices, and underneath the live scene while it loads */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={STILL[variant]} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain" />
      {near && live && !reduced && (
        <Quiet fallback={null}>
          <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
            <Scene variant={variant} running={visible && active && !reduced} onReady={() => setReady(true)} />
          </div>
        </Quiet>
      )}
      {tag && <span className="pointer-events-none absolute right-3 top-3 hidden rounded-md md:block bg-black/45 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/85">3D render</span>}
    </div>
  );
}
