/**
 * The calm camera (Rushes 5.0.1, edit/calm.js) applied to the punch-ins a plan asks for. A plan's zooms are spans
 * of source frames; this keeps the ones the rule allows:
 *   - each at most CALM.punch (112 %),
 *   - each starting at least CALM.cooldown seconds after the one before it ended,
 *   - together at most CALM.share of the clips (and at least one),
 *   - never on two clips running.
 * Zooms a person made in the manual editor never come through here (lib/editor/manual-spec.ts keeps them as made).
 * Pure: no server-only import.
 */
import { CALM } from "./rushes/edit/calm.js";

export type SourceZoom = { startF: number; endF: number; scale: number };
type Span = { inF: number; outF: number };

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Which clip (index) a source frame falls in, or -1. */
function clipAt(clips: readonly Span[], f: number): number {
  return clips.findIndex((c) => c.inF <= f && f < c.outF);
}

export function calmZooms(zooms: readonly SourceZoom[], fps: number, clips: readonly Span[] = []): SourceZoom[] {
  const gap = Math.round(CALM.cooldown * fps);
  const most = Math.max(1, Math.floor(clips.length * CALM.share));
  const kept: SourceZoom[] = [];
  let lastEnd = -Infinity;
  let lastClip = -Infinity;
  for (const z of [...zooms].sort((a, b) => a.startF - b.startF)) {
    if (z.startF < lastEnd + gap) continue;
    const clip = clips.length ? clipAt(clips, Math.round((z.startF + z.endF) / 2)) : -1;
    if (clip >= 0 && clip - lastClip < 2) continue;
    if (clips.length && kept.length >= most) break;
    kept.push({ ...z, scale: r2(Math.min(CALM.punch, Math.max(1, z.scale))) });
    lastEnd = z.endF;
    if (clip >= 0) lastClip = clip;
  }
  return kept;
}

export { CALM };
