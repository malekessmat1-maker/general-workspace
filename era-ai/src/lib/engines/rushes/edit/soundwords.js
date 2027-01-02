// Words that call for a sound. A price said out loud gets the till, "sold" gets the gavel, a number going down
// or up gets a fall or a climb. Found here, in the words, by rule: no AI is asked which sound goes where.
// Words are { w, t (seconds into the scene), d, s (seconds into the file) } as sceneWords gives them.
import { numberSpans } from './numbers.js';

const bare = (w) => String(w == null ? '' : w).toLowerCase().replace(/[^\p{L}\p{N}$€£%']/gu, '');
const DOWN = new Set(['dropped', 'drop', 'drops', 'down', 'cut', 'slashed', 'reduced', 'discount', 'discounted', 'cheaper', 'saved', 'save', 'lower', 'lowered', 'fell', 'off', 'only', 'just']);
const UP = new Set(['doubled', 'tripled', 'grew', 'grown', 'raised', 'increased', 'jumped', 'climbed', 'up', 'rose', 'more']);
const WEAK = new Set(['paid', 'profit', 'profits', 'revenue', 'cash', 'bought', 'earned', 'income', 'refund']);
const NOT_A_DEAL_BEFORE = new Set(['big', 'great', 'good', 'huge', 'real', 'bigger', 'biggest']);
const NOT_A_DEAL_AFTER = new Set(['with', 'of', 'breaker', 'breakers']);

/**
 * The moments in a scene's words that call for a sound:
 *   [{ t (seconds into the scene), s (seconds into the file, for a name that survives a re-cut), event, strong }]
 * event: money (a price is said), drop (a price or a share going down), up (going up), sold (a sale closing).
 * `strong` ones are always worth a sound; the others only where sounds are sparse.
 */
export function soundWords(words) {
  const list = Array.isArray(words) ? words : [];
  if (!list.length) return [];
  const out = [];
  const raw = list.map((x) => [x.t, x.t + (x.d || 0.2), x.w]);
  for (const sp of numberSpans(raw)) {
    if (sp.kind !== 'money' && sp.kind !== 'percent') continue;
    // What the words just before (and the one just after) say about which way it went.
    const near = [];
    for (let k = Math.max(0, sp.i0 - 4); k < sp.i0; k++) near.push(bare(list[k].w));
    for (let k = sp.i1; k < Math.min(list.length, sp.i1 + 2); k++) near.push(bare(list[k].w));
    const down = near.some((w) => DOWN.has(w)), up = near.some((w) => UP.has(w));
    const event = down && !up ? 'drop' : up && !down ? 'up' : sp.kind === 'money' ? 'money' : '';
    if (event) out.push({ t: list[sp.i0].t, s: list[sp.i0].s, event, strong: true });
  }
  list.forEach((x, i) => {
    const w = bare(x.w);
    if (w === 'sold') out.push({ t: x.t, s: x.s, event: 'sold', strong: true });
    else if (w === 'deal' && !NOT_A_DEAL_BEFORE.has(bare((list[i - 1] || {}).w)) && !NOT_A_DEAL_AFTER.has(bare((list[i + 1] || {}).w))) out.push({ t: x.t, s: x.s, event: 'sold', strong: false });
    else if (WEAK.has(w)) out.push({ t: x.t, s: x.s, event: 'money', strong: false });
  });
  return out.sort((a, b) => a.t - b.t);
}
