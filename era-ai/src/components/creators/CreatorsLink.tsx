"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const DURATION = 950;

/**
 * The way into Era for Creators. Clicking opens a black iris from the click point with the
 * Era for Creators title drawing in over a blue light sweep, then hands over to the page (which
 * continues the same black stage). Modified clicks open normally; reduced motion skips the show.
 */
export function CreatorsLink({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!at) return;
    const timer = setTimeout(() => router.push("/creators"), DURATION);
    return () => clearTimeout(timer);
  }, [at, router]);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    router.prefetch("/creators");
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ x: e.clientX || r.left + r.width / 2, y: e.clientY || r.top + r.height / 2 });
  };

  return (
    <>
      <Link href="/creators" onClick={onClick} className={className}>
        {children}
      </Link>
      {at && typeof document !== "undefined" && createPortal(<Curtain x={at.x} y={at.y} />, document.body)}
    </>
  );
}

function Curtain({ x, y }: { x: number; y: number }) {
  const words = ["ERA", "FOR", "CREATORS"];
  return (
    <div
      aria-live="polite"
      className="creators fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      style={{ ["--cx" as string]: `${x}px`, ["--cy" as string]: `${y}px`, animation: "cr-iris 720ms cubic-bezier(0.7,0,0.2,1) both" }}
    >
      <span className="sr-only">Opening Era for Creators</span>
      <div aria-hidden className="pointer-events-none absolute inset-x-[-20%] bottom-[-55%] h-[90%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(59,108,255,0.55),rgba(59,108,255,0.12)_60%,transparent)] blur-2xl" style={{ animation: "cr-fade 900ms ease 200ms both" }} />
      <div className="relative text-center">
        <p className="flex items-center justify-center gap-[0.35em] font-display text-[clamp(1.8rem,6vw,4.25rem)] font-semibold tracking-[-0.03em]">
          {words.map((w, i) => (
            <span key={w} className={cn("inline-block", w === "CREATORS" && "text-[#8FB0FF]")} style={{ animation: `cr-rise 700ms cubic-bezier(0.16,1,0.3,1) ${260 + i * 110}ms both` }}>
              {w}
            </span>
          ))}
        </p>
        <div className="relative mx-auto mt-5 h-px w-56 overflow-hidden bg-white/10" style={{ animation: "cr-fade 400ms ease 400ms both" }}>
          <span className="absolute inset-y-0 left-0 w-full bg-[linear-gradient(90deg,transparent,#3B6CFF,#fff,#3B6CFF,transparent)]" style={{ animation: "cr-sweep 900ms cubic-bezier(0.65,0,0.35,1) 420ms both" }} />
        </div>
      </div>
    </div>
  );
}
