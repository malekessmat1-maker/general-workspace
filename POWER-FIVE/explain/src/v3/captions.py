#!/usr/bin/env python3
"""v3 captions: chunks of the recorded words (indices into production/v3_words.json), each word shown at its own safe time ('show': never before
the spoken word, see src/v3/words.py). Styles: hook (huge, centre, under the mark), norm (lower-middle), big (huge stacked lines over the mission shots),
end (the end card's own text). Yellow = key words. -> production/v3_captions.json, then checks that no word is shown early."""
import json, math, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WDS = json.load(open(R + '/production/v3_words.json'))
CH = [([0, 1], 'hook'), ([2, 3, 4, 5, 6], 'norm'), ([7, 8, 9, 10], 'norm'), ([11, 12, 13], 'norm'), ([14, 15], 'norm'), ([16, 17, 18, 19], 'norm'), ([20, 21, 22], 'norm'),
      ([23], 'norm'), ([24, 25, 26], 'norm'), ([27, 28, 29], 'norm'), ([30, 31, 32, 33], 'norm'), ([34, 35], 'norm'), ([36, 37, 38], 'norm'), ([39, 40], 'norm'), ([41, 42, 43], 'norm'),
      ([44, 45], 'norm'), ([46, 47], 'norm'), ([48, 49], 'norm'), ([50, 51], 'norm'), ([52, 53], 'norm'), ([54], 'norm'), ([55, 56], 'norm'), ([57, 58, 59], 'norm'), ([60, 61], 'norm'),
      ([62, 63], 'norm'), ([64, 65, 66], 'norm'), ([67, 68], 'norm'), ([69, 70, 71], 'norm'), ([72, 73, 74], 'norm'), ([75, 76, 77, 78], 'norm'), ([79, 80, 81, 82], 'norm'),
      ([83, 84], 'norm'), ([85, 86], 'norm'), ([87, 88], 'norm'), ([89, 90, 91], 'norm'), ([92, 93], 'norm'), ([94], 'norm'), ([95, 96], 'norm'), ([97], 'norm'), ([98, 99], 'norm'),
      ([100, 101, 102, 103, 104], 'big'), ([105, 106, 107, 108], 'big'), ([109, 110], 'hook'), ([111], 'end'), ([112, 113, 114, 115], 'end')]
YEL = {1, 23, 25, 28, 33, 35, 38, 40, 42, 44, 50, 60, 63, 66, 68, 71, 86, 90, 91, 93, 97, 100, 101, 102, 105, 108, 110, 111}
BIGLINES = {100: 0, 101: 0, 102: 0, 103: 1, 104: 1, 105: 0, 106: 0, 107: 1, 108: 1}
assert sorted(i for c, _ in CH for i in c) == list(range(len(WDS))), 'every word exactly once, in order'
out = []
for k, (idx, st) in enumerate(CH):
    t0 = WDS[idx[0]]['show']; nxt = WDS[CH[k + 1][0][0]]['show'] if k + 1 < len(CH) else 99
    t1 = min(nxt, WDS[idx[-1]]['e'] + .55) if st != 'end' else 99
    if st == 'hook' and k == 0: t1 = nxt
    out.append(dict(style=st, t0=t0, t1=round(t1, 4), words=[dict(i=i, w=WDS[i]['w'].upper() if st != 'end' else WDS[i]['w'], show=WDS[i]['show'], yel=i in YEL, line=BIGLINES.get(i, 0)) for i in idx]))
json.dump(out, open(R + '/production/v3_captions.json', 'w'), indent=0)
# the never-early check: the first frame a word can appear is ceil(show*30); it must not be before the latest model start for that word
early = [(c['words'][j]['w'], WDS[c['words'][j]['i']]['src']) for c in out for j in range(len(c['words'])) if math.ceil(c['words'][j]['show'] * 30 - 1e-6) / 30 < max(WDS[c['words'][j]['i']]['src'])]
gaps = [w2['show'] - w1['e'] for w1, w2 in zip(WDS, WDS[1:])]
print(f'{len(out)} chunks, {len(WDS)} words; early words: {len(early)} {early}; median lag of caption after the later model start: '
      f"{sorted(math.ceil(w['show']*30-1e-6)/30 - max(w['src']) for w in WDS)[len(WDS)//2]*1000:.0f} ms")
