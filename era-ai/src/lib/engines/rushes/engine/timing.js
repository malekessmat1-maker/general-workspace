// When each part of a graphic arrives, in frames. It is here, apart from the kit, so that the editor's pass
// (which puts a click on each point of a list) and the kit (which draws the point) count the same way.

/** The frame, from the start of a list, on which each of its points arrives. */
export function listTimes(props, fps = 30) {
  const p = props || {};
  const n = Array.isArray(p.items) ? Math.min(6, p.items.length) : 0;
  const cards = p.mode === 'cards';
  // A panel keeps the pace it has always had: the first point 8 frames in (at 30 frames a second), then one
  // every 0.45 s. Cards come a little quicker, and with no heading the first card is there at once.
  const every = Math.max(4 / fps, Number(p.every) > 0 ? Number(p.every) : cards ? 0.42 : 0.45);
  const lead = cards ? (String(p.title || '').trim() ? 0.34 : 0) : 8 / 30;
  const said = Array.isArray(p.times) ? p.times : [];
  const out = [];
  let last = -Infinity;
  for (let k = 0; k < n; k++) {
    const t = said[k] != null && isFinite(Number(said[k])) && Number(said[k]) >= 0 ? Number(said[k]) : null;
    // A point that is said has its own time; one that is not follows the one before it.
    let f = t != null ? Math.round(t * fps) : k === 0 || last === -Infinity ? Math.round(lead * fps) : last + Math.round(every * fps);
    if (f <= last) f = last + Math.max(2, Math.round(fps * 0.12));
    out.push(f);
    last = f;
  }
  return out;
}

/** The steps of a line of progress, with the second each one is reached (from the start of the graphic). */
export function stepTimes(props, seconds) {
  const n = Math.min(6, (Array.isArray(props.items) ? props.items : []).map((v) => (v == null ? '' : String(v).trim())).filter(Boolean).length);
  if (n < 2) return [];
  const room = Math.max(0.4, seconds * 0.72 - 0.5);
  const gap = Math.min(Math.min(6, Math.max(0.3, Number(props.every) > 0 ? Number(props.every) : 1.2)), room / (n - 1));
  return Array.from({ length: n }, (_, i) => Math.round((i === 0 ? 0 : 0.5 + (i - 1) * gap) * 100) / 100);
}
