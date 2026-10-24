"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { DnaHelix } from "./DnaHelix";

const STEPS = ["Starting Era DNA", "Loading your editing profiles", "Mapping pacing, transitions and type", "Ready"];
const BOOT_MS = 500;
const OUT_MS = 200;
const DNA_BOOT_KEY = "era.dna.booted.v1";

/**
 * Era DNA's opening: fast spin-up on first visit in a session, instant on repeat visits.
 * Click or press Escape to skip.
 */
export function DnaBoot({ onReveal, onDone }: { onReveal?: () => void; onDone?: () => void }) {
  const [phase, setPhase] = useState<"in" | "out" | "done">("in");
  const [step, setStep] = useState(0);
  const [ms, setMs] = useState(BOOT_MS);
  const callbacks = useRef({ onReveal, onDone });
  useLayoutEffect(() => {
    callbacks.current = { onReveal, onDone };
  });

  useEffect(() => {
    let seen = false;
    try {
      seen = Boolean(sessionStorage.getItem(DNA_BOOT_KEY));
      sessionStorage.setItem(DNA_BOOT_KEY, "1");
    } catch {}
    if (seen) {
      callbacks.current.onReveal?.();
      callbacks.current.onDone?.();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- skip boot overlay on repeat visit
      setPhase("done");
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const total = reduce ? 250 : BOOT_MS;
    setMs(total);
    const timers = STEPS.map((_, i) => setTimeout(() => setStep(i), (total / STEPS.length) * i));
    timers.push(setTimeout(() => setPhase("out"), total));
    return () => {
      timers.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (phase !== "out") return;
    document.documentElement.style.overflow = "";
    callbacks.current.onReveal?.();
    const t = setTimeout(() => {
      setPhase("done");
      callbacks.current.onDone?.();
    }, OUT_MS);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    const skip = (e: KeyboardEvent) => e.key === "Escape" && setPhase((p) => (p === "in" ? "out" : p));
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, []);

  if (phase === "done") return null;
  return (
    <div
      role="status"
      aria-live="polite"
      onClick={() => setPhase((p) => (p === "in" ? "out" : p))}
      className="creators fixed inset-0 z-[90] flex cursor-pointer flex-col items-center justify-center overflow-hidden"
      style={phase === "out" ? { animation: `cr-boot-out ${OUT_MS}ms cubic-bezier(0.7,0,0.3,1) both` } : undefined}
    >
      {/* Star dust and the blue horizon, like the Era for Creators stage. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(1px_1px_at_12%_18%,#fff9,transparent),radial-gradient(1px_1px_at_78%_12%,#fff8,transparent),radial-gradient(1px_1px_at_34%_72%,#fff7,transparent),radial-gradient(1px_1px_at_88%_64%,#fff9,transparent),radial-gradient(1px_1px_at_58%_30%,#fff6,transparent),radial-gradient(1px_1px_at_22%_48%,#fff5,transparent)]" style={{ animation: "cr-twinkle 3.2s ease-in-out infinite" }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-[-25%] bottom-[-62%] h-[95%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(59,108,255,0.5),rgba(59,108,255,0.1)_62%,transparent)] blur-2xl" style={{ animation: "cr-fade 1.2s ease both" }} />

      <div className="relative flex flex-col items-center" style={{ animation: "cr-fade 500ms ease both" }}>
        <DnaHelix rows={14} pitch={20} radius={84} bar={8.5} speed={1.6} label="Era DNA loading" />
        <div className="mt-8 flex items-center gap-2.5" style={{ animation: "cr-rise 800ms cubic-bezier(0.16,1,0.3,1) 250ms both" }}>
          <LogoMark className="size-6 text-white" />
          <span className="font-display text-2xl font-semibold tracking-[-0.03em]">
            Era <span className="text-[#8FB0FF]">DNA</span>
          </span>
        </div>
        <p className="mt-3 h-5 font-mono text-xs tracking-wide text-white/55" key={step} style={{ animation: "cr-fade 300ms ease both" }}>
          {STEPS[step]}
          {step < STEPS.length - 1 ? "…" : ""}
        </p>
        <div className="mt-5 h-[3px] w-56 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div className="h-full origin-left rounded-full bg-[linear-gradient(90deg,#3B6CFF,#8FB0FF,#fff)]" style={{ animation: `cr-progress ${ms}ms cubic-bezier(0.45,0,0.2,1) both` }} />
        </div>
      </div>
      <p className="absolute bottom-6 text-[11px] text-white/35">Click or press Esc to skip</p>
    </div>
  );
}
