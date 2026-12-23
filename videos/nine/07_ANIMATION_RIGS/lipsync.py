"""Mouth shapes for the Samurai, from a voice take and its exact script. Knows nothing about his drawing: the rig maps these names to his own mouths.
   lipsync.py VOICE.mp3 SCRIPT.txt OUT.json [fps]
   mouth[i]  one of X rest, M closed, A open, E wide, S teeth, O round, U pucker, F lip under teeth, L tongue, K half open
   jaw[i]    0..1, how far it opens, from the loudness of the take
   accents   seconds where he stresses a word (brow, plate or head move)
   pauses    [start, end] of silences over 0.45 s (blink at the start, hold, never fidget)"""
import sys, json, re, difflib, numpy as np, librosa
VIS = {**dict.fromkeys('ماب', 'M'), 'ا': 'A', 'أ': 'A', 'آ': 'A', 'ى': 'A', 'ة': 'A', 'ع': 'A', 'ح': 'A', 'ه': 'A', 'إ': 'E', 'ي': 'E', 'ئ': 'E', 'ء': 'K', 'ؤ': 'U', 'و': 'U', 'ف': 'F',
       **dict.fromkeys('سزشصظث', 'S'), **dict.fromkeys('لنتدطرضذ', 'L'), **dict.fromkeys('كقجخغ', 'K'), 'َ': 'A', 'ِ': 'E', 'ُ': 'U'}
VIS['ا'] = 'A'; LONG = {'ا': 2.2, 'آ': 2.4, 'ى': 1.8, 'و': 1.8, 'ي': 1.8, 'ة': 1.2, 'َ': .8, 'ِ': .8, 'ُ': .8}
norm = lambda w: re.sub('[^ء-ي]', '', w).translate(str.maketrans('أإآىةؤئ', 'ااايهوي'))
def words(y, script):
    """the script's own words, timed: the recogniser gives the clock, the script gives the spelling"""
    from faster_whisper import WhisperModel
    s, _ = WhisperModel('small', compute_type='int8', cpu_threads=1).transcribe(y, language='ar', beam_size=3, word_timestamps=True); H = [(w.word.strip(), w.start, w.end) for x in s for w in x.words]
    W = [w for w in re.sub(r'\[[^]]*\]', ' ', script).split() if norm(w)]; T = [None] * len(W)
    for tag, a, b, c, d in difflib.SequenceMatcher(None, [norm(w) for w in W], [norm(h[0]) for h in H], autojunk=False).get_opcodes():
        if tag in ('equal', 'replace') and d > c:
            t0, t1 = H[c][1], H[d - 1][2]; n = [max(1, len(norm(w))) for w in W[a:b]]; e = np.cumsum([0] + n) / sum(n)
            for i in range(a, b): T[i] = (H[c + i - a][1], H[c + i - a][2]) if tag == 'equal' else (t0 + (t1 - t0) * e[i - a], t0 + (t1 - t0) * e[i - a + 1])
    for i in range(len(T)):                                 # words the recogniser missed: share the gap
        if T[i] is None:
            j = next((k for k in range(i, len(T)) if T[k]), None); a = T[i - 1][1] if i else 0.; b = T[j][0] if j is not None else len(y) / 16000; n = (j if j is not None else len(T)) - i; T[i] = (a, a + max(.08, (b - a) / n))
    ok = sum(norm(w) in {norm(h[0]) for h in H} for w in W); return [(w, *t) for w, t in zip(W, T)], ok / max(1, len(W))
def shapes(y, W, fps):
    n = int(np.ceil(len(y) / 16000 * fps)); h = 16000 / fps; e = np.array([np.sqrt(np.mean(y[int(i * h):int((i + 1) * h)] ** 2) + 1e-12) for i in range(n)]); db = 20 * np.log10(e); top = np.percentile(db, 95); jaw = np.clip((db - top + 30) / 30, 0, 1); q = db < top - 27
    m = ['X'] * n
    for w, a, b in W:
        L = [c for c in w if c in VIS]
        if not L: continue
        v_ = [i for i in range(int(a * fps), min(n, int(np.ceil(b * fps)))) if not q[i]]        # only while there is sound
        if v_: a, b = max(a, v_[0] / fps), min(b, (v_[-1] + 1) / fps)
        g = np.array([LONG.get(c, 1.) for c in L]); t = a + (b - a) * np.concatenate([[0], np.cumsum(g) / g.sum()])
        for c, u, v in zip(L, t, t[1:]):
            for i in range(int(u * fps), max(int(u * fps) + 1, int(np.ceil(v * fps)))):
                if i < n: m[i] = 'O' if VIS[c] == 'U' and jaw[i] > .72 else VIS[c]
        for c, u in zip(L, t):                              # lips must be seen to close on b and m, whatever else happens
            if VIS[c] == 'M' and int(u * fps) < n: m[int(u * fps)] = 'M'
    m = ['X' if q[i] and (m[i] != 'M' or i and q[i - 1]) else m[i] for i in range(n)]
    for i in range(1, n - 1):                               # no one-frame flicker, except a lip closing
        if m[i] != m[i - 1] and m[i] != m[i + 1] and m[i] != 'M': m[i] = m[i - 1] if m[i - 1] != 'M' else m[i + 1]
    ac = [(a + (int(np.argmax(e[int(a * fps):max(int(a * fps) + 1, int(b * fps))]))) / fps, float(e[int(a * fps):max(int(a * fps) + 1, int(b * fps))].max())) for w, a, b in W if int(a * fps) < n]; th = np.percentile([v for _, v in ac], 78) if ac else 0; A = []
    for t, v in ac:
        if v >= th and (not A or t - A[-1] > .7): A.append(round(float(t), 3))
    P = []; i = 0
    while i < n:
        if q[i]:
            j = i
            while j < n and q[j]: j += 1
            if (j - i) / fps > .45: P.append([round(i / fps, 3), round(j / fps, 3)])
            i = j
        else: i += 1
    return m, [round(float(v), 3) for v in jaw], A, P
if __name__ == '__main__':
    y, _ = librosa.load(sys.argv[1], sr=16000); fps = int(sys.argv[4]) if len(sys.argv) > 4 else 24; W, ok = words(y, open(sys.argv[2]).read()); m, j, A, P = shapes(y, W, fps)
    json.dump(dict(voice=sys.argv[1].split('/')[-1], fps=fps, frames=len(m), words=[(w, round(a, 3), round(b, 3)) for w, a, b in W], mouth=m, jaw=j, accents=A, pauses=P), open(sys.argv[3], 'w'), ensure_ascii=False)
    from collections import Counter
    print(f'{len(m)} frames, {len(W)} words, {ok:.0%} recognised as written, changes per second {sum(a != b for a, b in zip(m, m[1:])) / len(m) * fps:.1f}, accents {A}, pauses {P}, {dict(Counter(m))}')
