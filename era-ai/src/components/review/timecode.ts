/** Frame-accurate time helpers for the review player. */

export const frameAt = (seconds: number, fps: number) => Math.max(0, Math.floor(seconds * fps + 1e-3));

/** The middle of a frame, so seeking lands on it whatever the browser rounds to. */
export const timeOfFrame = (frame: number, fps: number) => (frame + 0.5) / fps;

/** HH:MM:SS:FF (hours only when needed). */
export function timecode(frame: number, fps: number): string {
  const f = Math.max(0, Math.round(frame));
  const total = Math.floor(f / fps);
  const ff = f % fps;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${h ? `${p(h)}:` : ""}${p(m)}:${p(s)}:${p(ff)}`;
}
