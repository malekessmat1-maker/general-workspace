import type { SceneIcon } from "./types";

/** Simple line icons for motion scenes (no logos, no brand marks). 24×24 artboard. */
const PATHS: Record<SceneIcon, string[]> = {
  phone: ["M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5z", "M10.5 18.5h3"],
  megaphone: ["M3.5 10v4h3l7 4.5v-13L6.5 10z", "M17 9a4 4 0 0 1 0 6", "M6.5 14l1.5 5h2.5l-1-5"],
  heart: ["M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"],
  tag: ["M3 12.5V4.5A1.5 1.5 0 0 1 4.5 3h8l8.5 8.5-9.5 9.5z", "M8 8h.01"],
  burst: ["M12 2l2.2 5 5.3-1.6-2.4 4.9 4.4 3.2-5.4 1 .4 5.5L12 16.4 7.5 20l.4-5.5-5.4-1 4.4-3.2L4.5 5.4l5.3 1.6z"],
  arrow: ["M4 12h15", "M13 6l6 6-6 6"],
  star: ["M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"],
  box: ["M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z", "M3.5 7.5L12 12l8.5-4.5", "M12 12v9"],
};

export function Icon({ name, size, color, strokeWidth = 1.6 }: { name: SceneIcon; size: number; color: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
