"use client";

import { cn } from "@/lib/cn";

/**
 * A rough, in-browser idea of a camera move on a still (CSS only, nothing is sent anywhere). The engine makes the real
 * move; depth moves look flat here. With reduced motion the picture simply stays still.
 */
const MOVES: Record<string, string> = {
  ken_burns_in: "from{transform:scale(1)}to{transform:scale(1.15)}",
  ken_burns_out: "from{transform:scale(1.15)}to{transform:scale(1)}",
  pan_left: "from{transform:scale(1.14) translateX(5%)}to{transform:scale(1.14) translateX(-5%)}",
  pan_right: "from{transform:scale(1.14) translateX(-5%)}to{transform:scale(1.14) translateX(5%)}",
  tilt_up: "from{transform:scale(1.14) translateY(5%)}to{transform:scale(1.14) translateY(-5%)}",
  tilt_down: "from{transform:scale(1.14) translateY(-5%)}to{transform:scale(1.14) translateY(5%)}",
  dolly_in: "from{transform:scale(1)}to{transform:scale(1.32)}",
  dolly_out: "from{transform:scale(1.32)}to{transform:scale(1)}",
  crash_zoom: "0%{transform:scale(1)}70%{transform:scale(1.06)}82%{transform:scale(1.55)}88%{transform:scale(1.5) translate(1%,-1%)}100%{transform:scale(1.52)}",
  orbit: "from{transform:scale(1.2) translateX(-5%) rotate(-2deg)}to{transform:scale(1.2) translateX(5%) rotate(2deg)}",
  spiral_in: "from{transform:scale(1.05) rotate(-3deg)}to{transform:scale(1.3) rotate(2deg)}",
  drift: "from{transform:scale(1.12) translate(-3%,-2%)}to{transform:scale(1.12) translate(3%,2%)}",
  whip_in: "0%{transform:scale(1.1) translateX(-35%);filter:blur(6px)}30%{transform:scale(1.1) translateX(2%);filter:blur(0)}100%{transform:scale(1.1) translateX(0)}",
  handheld: "0%{transform:scale(1.08) translate(0,0)}25%{transform:scale(1.08) translate(.6%,-.4%)}50%{transform:scale(1.08) translate(-.4%,.5%)}75%{transform:scale(1.08) translate(.5%,.3%)}100%{transform:scale(1.08) translate(0,0)}",
  parallax_push: "from{transform:scale(1)}to{transform:scale(1.22)}",
  parallax_slide: "from{transform:scale(1.15) translateX(-4%)}to{transform:scale(1.15) translateX(4%)}",
  dolly_zoom: "from{transform:scale(1.3)}to{transform:scale(1)}",
};

export function moveCss(preset: string): string {
  return MOVES[preset] ?? MOVES.ken_burns_in;
}

export function CameraPreview({ src, preset, seconds, aspect, className, alt = "" }: { src: string; preset: string; seconds: number; aspect: string; className?: string; alt?: string }) {
  const name = `era-move-${preset.replace(/[^a-z0-9_]/g, "")}`;
  const [w, h] = aspect.split(":").map(Number);
  return (
    <div className={cn("relative overflow-hidden rounded-[var(--radius-md)] bg-screen", className)} style={{ aspectRatio: `${w || 9} / ${h || 16}` }}>
      <style>{`@keyframes ${name}{${moveCss(preset)}}`}</style>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL or a signed link, not an optimisable asset */}
      <img
        src={src}
        alt={alt}
        className="absolute inset-0 size-full object-cover motion-reduce:!animate-none"
        style={{ animation: `${name} ${Math.max(1, seconds)}s ease-in-out infinite alternate` }}
      />
    </div>
  );
}
