// The seed of a take. Every choice Rushes makes by itself when it dresses a cut (which motion style, how each
// graphic arrives, which way cards are laid out, which transition, which sound, which stock clip, where its own
// zooms and B-roll fall) is drawn from this one short code. Nothing here asks an AI anything.
//
// 5.0.1: the seed is never shown and never asked for. Every new video, every new take and every re-roll gets a
// fresh one from the computer's cryptographic random source, mixed with the clock and a count, so the same clip
// made again is never the same edit twice. It stays on the take only so that the take itself is drawn the same
// way every time it is opened, exported or undone to. (5.0.0 showed it on the start page and in the panel, let
// one be typed in and let one be locked for every take; a seed locked then is no longer read.)

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U: read aloud without mistakes

let made = 0;
/**
 * A fresh seed: twelve characters (sixty bits). From the system's cryptographic random numbers (getRandomValues,
 * and randomUUID where there is one), mixed with the time to the microsecond and a count of the seeds made so
 * far, so two made in the same instant differ even on a machine with no random source worth the name.
 */
export function newSeed() {
  const n = new Uint32Array(3);
  const c = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : null;
  if (c && c.getRandomValues) c.getRandomValues(n); else for (let i = 0; i < 3; i++) n[i] = (Math.random() * 4294967296) >>> 0;
  if (c && typeof c.randomUUID === 'function') { const u = c.randomUUID().replace(/-/g, ''); for (let i = 0; i < 3; i++) n[i] ^= parseInt(u.slice(i * 8, i * 8 + 8), 16) >>> 0; }
  const t = Date.now();
  made = (made + 1) >>> 0;
  n[0] ^= (t ^ Math.floor(Math.random() * 4294967296)) >>> 0;
  n[1] ^= (Math.floor(t / 4294967296) ^ ((typeof performance !== 'undefined' ? performance.now() * 1000 : 0) >>> 0)) >>> 0;
  n[2] ^= Math.imul(made, 2654435761) >>> 0;
  let out = '';
  for (let i = 0; i < 12; i++) out += ALPHABET[(n[i >> 2] >>> ((i & 3) * 7)) & 31];
  return out;
}

/** A seed someone typed, tidied: letters and digits, upper case, at most 16. Empty when there is nothing usable. */
export const cleanSeed = (s) => String(s == null ? '' : s).toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 16);

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}

/** A number from 0 up to (not including) 1 for this seed and this question. The same two always give the same number. */
export const seedFloat = (seed, key) => hash(String(seed) + '\u0001' + String(key)) / 4294967296;
/** A whole number from 0 to n - 1. */
export const seedInt = (seed, key, n) => (n > 0 ? Math.floor(seedFloat(seed, key) * n) % n : 0);
/** One of a list. */
export const seedPick = (list, seed, key) => (list && list.length ? list[seedInt(seed, key, list.length)] : undefined);

/**
 * The palette a seed picks for a coded take (a starter template): one of the palettes its code offers, never
 * the one it already wears when there is another. props: the take's props now. null when there are none.
 */
export function palettePick(palettes, seed, props) {
  const list = (Array.isArray(palettes) ? palettes : []).filter((x) => x && typeof x === 'object' && Object.keys(x).length);
  if (!list.length) return null;
  const p = props || {};
  const wears = (pal) => Object.entries(pal).every(([k, v]) => !(k in p) || String(p[k]).toUpperCase() === String(v).toUpperCase());
  let i = seedInt(seed, 'palette', list.length);
  if (list.length > 1 && wears(list[i])) i = (i + 1) % list.length;
  return list[i];
}
