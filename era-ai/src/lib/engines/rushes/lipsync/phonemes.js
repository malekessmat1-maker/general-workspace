// 7.2: words to ARPAbet phonemes: the CMU pronouncing dictionary (134k words, stress-marked), and for anything it
// lacks (names, coinages, typos) an orthographic letter-to-sound fallback with the common English digraphs.
import { dictionary } from 'cmu-pronouncing-dictionary';

const DIGRAPHS = [
  ['tch', ['CH']], ['igh', ['AY1']], ['ough', ['AO1']], ['augh', ['AO1']], ['tion', ['SH', 'AH0', 'N']], ['sion', ['ZH', 'AH0', 'N']],
  ['ch', ['CH']], ['sh', ['SH']], ['th', ['TH']], ['ph', ['F']], ['wh', ['W']], ['ck', ['K']], ['ng', ['NG']], ['qu', ['K', 'W']], ['gh', []], ['kn', ['N']], ['wr', ['R']],
  ['ee', ['IY1']], ['ea', ['IY1']], ['oo', ['UW1']], ['ou', ['AW1']], ['ow', ['OW1']], ['oa', ['OW1']], ['ai', ['EY1']], ['ay', ['EY1']], ['oi', ['OY1']], ['oy', ['OY1']], ['au', ['AO1']], ['aw', ['AO1']], ['ew', ['UW1']], ['ie', ['IY1']], ['ue', ['UW1']], ['er', ['ER0']], ['ar', ['AA1', 'R']], ['or', ['AO1', 'R']], ['ir', ['ER1']], ['ur', ['ER1']],
];
const SINGLE = { a: ['AE1'], b: ['B'], c: ['K'], d: ['D'], e: ['EH1'], f: ['F'], g: ['G'], h: ['HH'], i: ['IH1'], j: ['JH'], k: ['K'], l: ['L'], m: ['M'], n: ['N'], o: ['AA1'], p: ['P'], q: ['K'], r: ['R'], s: ['S'], t: ['T'], u: ['AH1'], v: ['V'], w: ['W'], x: ['K', 'S'], y: ['Y'], z: ['Z'] };

/** Letter-to-sound for a word the dictionary does not know. */
export function g2p(word) {
  let w = String(word).toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return [];
  const out = [];
  // a final silent e lengthens the vowel before it (make, note)
  const magicE = w.length > 3 && w.endsWith('e') && !/[aeiou]e$/.test(w);
  if (magicE) w = w.slice(0, -1);
  for (let i = 0; i < w.length;) {
    const d = DIGRAPHS.find(([g]) => w.startsWith(g, i));
    if (d) { out.push(...d[1]); i += d[0].length; continue; }
    const ch = w[i];
    if (ch === 'c' && /[eiy]/.test(w[i + 1] || '')) out.push('S');
    else if (ch === 'g' && /[eiy]/.test(w[i + 1] || '') && i > 0) out.push('JH');
    else if (ch === 'y' && i > 0) out.push(i === w.length - 1 ? 'IY0' : 'IH0');
    else if (magicE && 'aeiou'.includes(ch) && i === w.length - 2) out.push({ a: 'EY1', e: 'IY1', i: 'AY1', o: 'OW1', u: 'UW1' }[ch]);
    else if (SINGLE[ch]) out.push(...SINGLE[ch]);
    i++;
  }
  // collapse doubled consonants (ll, ss, tt)
  return out.filter((p, i) => i === 0 || p !== out[i - 1] || /\d/.test(p));
}

/** The phonemes of a word: { phones: ['HH','AH0','L','OW1'], source: 'cmu'|'g2p' }. */
export function phonemesOf(word) {
  const w = String(word).toLowerCase().replace(/[^a-z']/g, '');
  if (!w) return { phones: [], source: 'none' };
  const hit = dictionary[w] || dictionary[w.replace(/'/g, '')];
  if (hit) return { phones: hit.split(' '), source: 'cmu' };
  return { phones: g2p(w), source: 'g2p' };
}

export const dictionarySize = () => Object.keys(dictionary).length;
export const isVowel = (p) => /\d$/.test(p);
export const stressOf = (p) => (isVowel(p) ? Number(p.slice(-1)) : -1);
