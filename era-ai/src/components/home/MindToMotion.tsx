"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, Play } from "lucide-react";

/**
 * "Idea → video" band: a glowing profile whose head dissolves into a living network of light,
 * with real sample videos drifting out of it like thoughts becoming footage.
 * Canvas for the head + network + sparks; video bubbles are DOM so they play natively.
 * Pauses off-screen, and draws a single still frame with reduced motion.
 */

// A stylised side profile facing left, in a 100 × 120 box.
const PROFILE =
  "M78 30 C78 12 60 4 46 8 C36 11 31 20 31 30 C31 35 30 38 28 42 L22 52 C21 54 23 55 26 55 C26 57 25 58 26 59 C24 60 24 61 26 62 C25 63 25 64 27 65 C27 68 28 72 32 74 C36 76 42 76 46 75 C48 82 48 90 46 100 L46 120 L86 120 C81 106 79 95 81 85 C87 70 89 50 78 30 Z";

const steps = [
  { id: "pod", title: "Say what you see", body: "Describe the video in a sentence — or drop in your footage." },
  { id: "fm", title: "Era directs it", body: "Captions, motion graphics, pacing and palette, planned for you." },
  { id: "parcel", title: "Watch it render", body: "The finished video lands in your chat, ready to download." },
] as const;

/** Video "thoughts" leaving the head: position (% of stage), size (px), float delay (s). */
const bubbles = [
  { id: "food", x: 60, y: 14, size: 92, delay: 0 },
  { id: "skin", x: 76, y: 32, size: 72, delay: 1.6 },
  { id: "app", x: 66, y: 54, size: 58, delay: 3.1 },
  { id: "silk", x: 82, y: 6, size: 54, delay: 2.2 },
  { id: "roof", x: 80, y: 60, size: 84, delay: 0.8 },
] as const;

export function MindToMotion() {
  return (
    <section id="idea" aria-labelledby="idea-title" className="defer-render relative isolate scroll-mt-16 overflow-hidden bg-[#07061a] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_80%_at_70%_40%,#2a1f8f_0%,#120d4a_45%,#07061a_80%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08] mix-blend-screen [background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22160%22><filter id=%22n%22><feTurbulence baseFrequency=%220.9%22 numOctaves=%222%22/></filter><rect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23n)%22/></svg>')]" />

      <div className="container-era grid items-center gap-10 py-20 md:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        <div className="relative z-10 max-w-xl">
          <p className="t-label flex items-center gap-2 text-[#c9a8ff]">
            <span className="size-1.5 rounded-full bg-[#ff5ad1] shadow-[0_0_12px_#ff5ad1]" aria-hidden /> From idea to motion
          </p>
          <h2 id="idea-title" className="t-h2 mt-5">
            You imagine it.
            <br />
            <span className="bg-[linear-gradient(90deg,#9fb8ff,#c58bff_50%,#ff7ad9)] bg-clip-text text-transparent">Era directs it.</span>
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-white/70">
            The picture in your head becomes a finished video: captions, motion graphics, cuts and colour, edited for you in minutes.
          </p>

          <ol className="mt-10 grid gap-6">
            {steps.map((s, i) => (
              <li key={s.id} className="flex items-center gap-4">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-full ring-2 ring-[#8b6bff]/60 shadow-[0_0_24px_-4px_#8b6bff]">
                  <video src={`/samples/${s.id}.mp4`} poster={`/samples/${s.id}.jpg`} muted loop playsInline autoPlay preload="none" aria-hidden className="size-full object-cover" />
                </span>
                <div>
                  <p className="font-medium">
                    <span className="mr-2 font-mono text-xs text-[#c9a8ff]">0{i + 1}</span>
                    {s.title}
                  </p>
                  <p className="mt-0.5 text-sm text-white/60">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/chat" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[linear-gradient(90deg,#c13bff,#ff4fb8)] px-6 font-medium shadow-[0_10px_40px_-10px_#ff4fb8] transition-transform hover:-translate-y-0.5">
              Start with an idea <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href="#looks" className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 px-6 font-medium text-white/85 transition-colors hover:border-white/50 hover:text-white">
              <Play aria-hidden className="size-4" /> See the looks
            </Link>
          </div>
        </div>

        <MindStage />
      </div>
    </section>
  );
}

function MindStage() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = stage.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const profile = new Path2D(PROFILE);
    let w = 0;
    let h = 0;
    let scale = 1;
    let ox = 0;
    let oy = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Network nodes live inside the upper head (in profile units), plus a spray leaving the back of the head.
    type Node = { x: number; y: number; bx: number; by: number; ph: number; r: number; hue: number };
    const nodes: Node[] = [];
    const probe = document.createElement("canvas").getContext("2d")!;
    let tries = 0;
    while (nodes.length < 70 && tries++ < 4000) {
      const x = 30 + Math.random() * 60;
      const y = 6 + Math.random() * 62;
      if (probe.isPointInPath(profile, x, y) && x > 40) nodes.push({ x, y, bx: x, by: y, ph: Math.random() * 6.28, r: 0.35 + Math.random() * 0.5, hue: 230 + Math.random() * 90 });
    }
    for (let i = 0; i < 46; i++) {
      // Out of the crown and back of the head, fanning up and right.
      const t = Math.random();
      const x = 62 + t * 70 + (Math.random() - 0.5) * 18;
      const y = 26 - t * 30 + (Math.random() - 0.5) * 34;
      nodes.push({ x, y, bx: x, by: y, ph: Math.random() * 6.28, r: 0.4 + Math.random() * 1.6 * t, hue: 250 + Math.random() * 90 });
    }

    // Drifting sparks.
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number };
    const sparks: Spark[] = [];
    const spawn = () => sparks.push({ x: 60 + Math.random() * 22, y: 12 + Math.random() * 30, vx: 0.05 + Math.random() * 0.12, vy: -0.03 - Math.random() * 0.06, life: 0, max: 180 + Math.random() * 220, hue: [210, 270, 315, 20][Math.floor(Math.random() * 4)] });

    const resize = () => {
      const r = el.getBoundingClientRect();
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      // Fit the 100×120 profile to the stage height, anchored left-of-centre.
      scale = h / 120;
      ox = Math.max(0, w * 0.34 - 55 * scale);
      oy = 0;
    };

    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      // Head: dark body with a violet rim light.
      const body = ctx.createLinearGradient(20, 0, 90, 120);
      body.addColorStop(0, "#1b1650");
      body.addColorStop(0.55, "#0d0a2c");
      body.addColorStop(1, "#07061a");
      ctx.fillStyle = body;
      ctx.fill(profile);
      ctx.shadowColor = "rgba(150,120,255,0.9)";
      ctx.shadowBlur = 18;
      ctx.lineWidth = 0.45;
      ctx.strokeStyle = "rgba(170,150,255,0.85)";
      ctx.stroke(profile);
      ctx.shadowBlur = 0;

      // Face-side highlight.
      const glow = ctx.createRadialGradient(28, 45, 1, 28, 45, 30);
      glow.addColorStop(0, "rgba(140,170,255,0.35)");
      glow.addColorStop(1, "rgba(140,170,255,0)");
      ctx.save();
      ctx.clip(profile);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 100, 120);
      ctx.restore();

      // Network: nodes breathe; nearby ones link with faint lines.
      const s = t / 1000;
      for (const n of nodes) {
        n.x = n.bx + Math.sin(s * 0.7 + n.ph) * 0.9;
        n.y = n.by + Math.cos(s * 0.6 + n.ph) * 0.9;
      }
      ctx.lineWidth = 0.12;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 11) {
            ctx.strokeStyle = `hsla(${(a.hue + b.hue) / 2},90%,75%,${(1 - d / 11) * 0.55})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        const pulse = 0.6 + 0.4 * Math.sin(s * 1.6 + n.ph);
        ctx.fillStyle = `hsla(${n.hue},95%,70%,${0.55 + 0.45 * pulse})`;
        ctx.shadowColor = `hsla(${n.hue},100%,65%,0.9)`;
        ctx.shadowBlur = 6 * n.r;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * (0.8 + 0.3 * pulse), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Sparks rising out of the head.
      if (!reduce && sparks.length < 60 && Math.random() < 0.35) spawn();
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life++;
        const a = Math.sin((p.life / p.max) * Math.PI);
        ctx.fillStyle = `hsla(${p.hue},100%,72%,${a * 0.9})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.35, 0, Math.PI * 2);
        ctx.fill();
        if (p.life > p.max) sparks.splice(i, 1);
      }
      ctx.restore();
    };

    resize();
    let raf = 0;
    let visible = false;
    const loop = (t: number) => {
      draw(t);
      if (visible) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !reduce;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
      else draw(performance.now());
    });
    io.observe(el);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={stage} className="relative h-[420px] w-full sm:h-[520px] lg:h-[620px]" aria-hidden>
      <canvas ref={canvas} className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_62%,transparent_96%)]" />
      {bubbles.map((b) => (
        <span
          key={b.id}
          className="absolute overflow-hidden rounded-full ring-1 ring-white/30 shadow-[0_0_40px_-6px_rgba(170,120,255,0.9),inset_0_0_20px_rgba(255,255,255,0.25)] motion-safe:animate-[thought_9s_ease-in-out_infinite]"
          style={{ left: `${b.x}%`, top: `${b.y}%`, width: `clamp(${Math.round(b.size * 0.6)}px, ${b.size / 7}vw, ${b.size}px)`, aspectRatio: "1", animationDelay: `-${b.delay}s` }}
        >
          <video src={`/samples/${b.id}.mp4`} poster={`/samples/${b.id}.jpg`} muted loop playsInline autoPlay preload="none" className="size-full scale-110 object-cover" />
          <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_45%),radial-gradient(circle_at_70%_80%,rgba(160,90,255,0.35),transparent_60%)]" />
        </span>
      ))}
    </div>
  );
}
