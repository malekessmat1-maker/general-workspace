"use client";

import { useEffect, useRef } from "react";
import { CARD_META, CARD_TEX_H, CARD_TEX_W, drawCard, prepareArtworkFonts, type CardKind } from "@/lib/artwork";

const CARDS: { kind: CardKind; rest: number; category: string; label: string }[] = [
  { kind: "editing", rest: -7, category: "long", label: "Editing — open long-form and short-form work" },
  { kind: "motion", rest: 2, category: "motion", label: "Motion — open motion design and Blender work" },
  { kind: "growth", rest: 8, category: "strategy", label: "Growth — open content strategy work" },
];

interface Spring {
  x: number; y: number; rx: number; ry: number; lift: number;
  vx: number; vy: number; vrx: number; vry: number; vlift: number;
  tx: number; ty: number; trx: number; try_: number; tlift: number;
}
const spring = (): Spring => ({ x: 0, y: 0, rx: 0, ry: 0, lift: 0, vx: 0, vy: 0, vrx: 0, vry: 0, vlift: 0, tx: 0, ty: 0, trx: 0, try_: 0, tlift: 0 });

/**
 * The three hero cards. Their slots are the exact landing positions of the 3D
 * cards from the intro (read via data-card-slot / data-rest-rot), so the artwork
 * drawn here is pixel-identical to the WebGL textures at the moment of hand-off.
 */
export function HeroCards({ visible }: { visible: boolean }) {
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const inners = useRef<(HTMLDivElement | null)[]>([]);
  const shadows = useRef<(HTMLDivElement | null)[]>([]);
  const springs = useRef(CARDS.map(spring));
  const drag = useRef<{ i: number; sx: number; sy: number; moved: boolean; id: number } | null>(null);
  const raf = useRef(0);

  useEffect(() => {
    let alive = true;
    prepareArtworkFonts().then(() => {
      if (!alive) return;
      canvases.current.forEach((c, i) => {
        if (!c) return;
        c.width = CARD_TEX_W;
        c.height = CARD_TEX_H;
        drawCard(c.getContext("2d")!, CARDS[i].kind, CARD_TEX_W, CARD_TEX_H);
      });
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const tick = () => {
    let active = false;
    const k = 170;
    const d = 16;
    const dt = 1 / 60;
    springs.current.forEach((s, i) => {
      const step = (p: keyof Spring, v: keyof Spring, t: keyof Spring) => {
        const a = -k * ((s[p] as number) - (s[t] as number)) - d * (s[v] as number);
        (s[v] as number) += a * dt;
        (s[p] as number) += (s[v] as number) * dt;
        if (Math.abs((s[p] as number) - (s[t] as number)) > 0.01 || Math.abs(s[v] as number) > 0.01) active = true;
      };
      step("x", "vx", "tx");
      step("y", "vy", "ty");
      step("rx", "vrx", "trx");
      step("ry", "vry", "try_");
      step("lift", "vlift", "tlift");
      const el = inners.current[i];
      if (el) {
        el.style.transform = `translate3d(${s.x}px, ${s.y - s.lift * 10}px, 0) rotate(${CARDS[i].rest + s.x * 0.04}deg) perspective(900px) rotateX(${s.rx}deg) rotateY(${s.ry}deg) scale(${1 + s.lift * 0.04})`;
      }
      const sh = shadows.current[i];
      if (sh) {
        sh.style.transform = `translate3d(${s.x * 0.9 - s.ry * 1.2}px, ${s.y + 18 + s.lift * 14 + s.rx * 1.2}px, 0) rotate(${CARDS[i].rest}deg) scale(${0.92 + s.lift * 0.04})`;
        sh.style.opacity = String(0.35 + s.lift * 0.2);
      }
    });
    raf.current = active ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  };

  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const onMove = (i: number, e: React.PointerEvent<HTMLButtonElement>) => {
    const s = springs.current[i];
    const dr = drag.current;
    if (dr && dr.i === i && dr.id === e.pointerId) {
      const dx = e.clientX - dr.sx;
      const dy = e.clientY - dr.sy;
      if (Math.hypot(dx, dy) > 6) dr.moved = true;
      s.tx = dx;
      s.ty = dy;
      s.try_ = Math.max(-18, Math.min(18, dx * 0.08));
      s.trx = Math.max(-18, Math.min(18, -dy * 0.08));
      wake();
      return;
    }
    if (e.pointerType !== "mouse" || reduced()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    s.try_ = px * 22;
    s.trx = -py * 22;
    s.tlift = 1;
    wake();
  };
  const onLeave = (i: number) => {
    if (drag.current?.i === i) return;
    const s = springs.current[i];
    s.trx = s.try_ = s.tlift = 0;
    wake();
  };
  const onDown = (i: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    drag.current = { i, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    springs.current[i].tlift = 1.4;
    wake();
  };
  const release = (i: number) => {
    const s = springs.current[i];
    s.tx = s.ty = s.trx = s.try_ = 0;
    s.tlift = 0;
    wake();
  };
  const onUp = (i: number, e: React.PointerEvent<HTMLButtonElement>) => {
    const dr = drag.current;
    drag.current = null;
    release(i);
    if (dr && !dr.moved && e.type === "pointerup") open(i);
  };
  const open = (i: number) => {
    window.dispatchEvent(new CustomEvent("power:showcase", { detail: { category: CARDS[i].category } }));
    const target = document.querySelector("#work");
    if (target && !window.__lenis) target.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" });
    else if (target) window.__lenis?.scrollTo(target as HTMLElement, { offset: -16 });
  };

  return (
    <div className="relative h-full w-full" aria-label="POWER capabilities">
      {CARDS.map((c, i) => (
        <div
          key={c.kind}
          data-card-slot={c.kind}
          data-rest-rot={c.rest}
          className={`hero-card-slot hero-card-slot--${c.kind} absolute`}
          style={{ visibility: visible ? "visible" : "hidden" }}
        >
          <div
            ref={(el) => {
              shadows.current[i] = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[8%] bottom-0 top-[30%] rounded-[24px] bg-[radial-gradient(closest-side,rgba(105,14,34,0.55),rgba(11,11,13,0))] blur-2xl transition-opacity duration-700"
            style={{ transform: `translate3d(0,18px,0) rotate(${c.rest}deg) scale(0.92)`, opacity: visible ? 0.35 : 0 }}
          />
          <button
            type="button"
            aria-label={c.label}
            onPointerMove={(e) => onMove(i, e)}
            onPointerLeave={() => onLeave(i)}
            onPointerDown={(e) => onDown(i, e)}
            onPointerUp={(e) => onUp(i, e)}
            onPointerCancel={(e) => onUp(i, e)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                open(i);
              }
            }}
            onClick={(e) => {
              // Pointer clicks are handled in onPointerUp (to tell drags from clicks); keyboard clicks have detail 0.
              if (e.detail === 0) open(i);
            }}
            className="group absolute inset-0 block cursor-grab touch-pan-y select-none rounded-[6%/4.32%] outline-none active:cursor-grabbing"
          >
            <div
              ref={(el) => {
                inners.current[i] = el;
              }}
              className="relative h-full w-full overflow-hidden rounded-[6%/4.32%] bg-char will-change-transform"
              style={{ transform: `rotate(${c.rest}deg)` }}
            >
              <canvas
                ref={(el) => {
                  canvases.current[i] = el;
                }}
                className="block h-full w-full"
                aria-hidden="true"
              />
              <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0)_40%,rgba(255,255,255,0.22)_50%,rgba(255,255,255,0)_60%)] bg-[length:250%_100%] bg-[position:120%_0] opacity-0 transition-[opacity,background-position] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:bg-[position:-20%_0] group-hover:opacity-100" />
              <span className="pointer-events-none absolute bottom-3 right-3 flex h-8 items-center gap-1.5 rounded-full bg-white/90 px-3 text-[11px] font-semibold text-ink opacity-0 transition-all duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                View {CARD_META[c.kind].title.toLowerCase()}
                <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden="true">
                  <path d="M2 10 10 2M4 2h6v6" stroke="currentColor" strokeWidth="1.6" fill="none" />
                </svg>
              </span>
            </div>
          </button>
        </div>
      ))}
    </div>
  );
}
