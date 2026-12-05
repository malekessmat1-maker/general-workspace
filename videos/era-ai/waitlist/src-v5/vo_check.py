#!/usr/bin/env python3
"""Verify every TTS take with faster-whisper (transcript vs script) + loudness/duration, and pick one take per line.
Writes <work>/vo/takes.json and <work>/vo/pick.json. Run with venv-tts python, HF_HOME=<work>/hf."""
import json, os, re, subprocess, unicodedata, numpy as np
from faster_whisper import WhisperModel
W = '/home/user/tools/era-waitlist-work'; T = W + '/vo/takes'
LINES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vo_lines.json')))
def norm(s):
    s = unicodedata.normalize('NFKC', s.lower()); s = re.sub(r'[ً-ْ]', '', s)   # Arabic diacritics
    s = s.replace('era ai', 'era a.i.').replace('a.i.', 'ai')
    NUM = {'1': 'one', '10': 'ten', '20': 'twenty'}
    return [NUM.get(w, w) for w in re.sub(r'[^\w\s]', ' ', s).split()]
def wer(ref, hyp):
    r, h = norm(ref), norm(hyp); d = np.arange(len(h) + 1)
    for i in range(1, len(r) + 1):
        nd = d.copy(); nd[0] = i
        for j in range(1, len(h) + 1): nd[j] = min(d[j] + 1, nd[j - 1] + 1, d[j - 1] + (r[i - 1] != h[j - 1]))
        d = nd
    return d[-1] / max(1, len(r))
def load(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
res = {}
for lid, lang, text in LINES:
    for f in sorted(x for x in os.listdir(T) if x.startswith(lid + '_') and x.endswith('.wav')):
        a = load(f'{T}/{f}'); segs, _ = m.transcribe(a, language=lang, word_timestamps=True, beam_size=5, initial_prompt='Era AI.' if lang == 'en' else None)
        segs = list(segs); hyp = ' '.join(s.text.strip() for s in segs); words = [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words]
        e = np.abs(a); act = np.where(e > 10 ** (-40 / 20))[0]
        res[f] = dict(line=lid, lang=lang, text=text, hyp=hyp, wer=round(wer(text, hyp), 3), dur=round(len(a) / 16000, 2),
                      speech=[round(act[0] / 16000, 2), round(act[-1] / 16000, 2)] if len(act) else None, words=words,
                      rms_db=round(float(20 * np.log10(np.sqrt((a ** 2).mean()) + 1e-9)), 1))
        print(f'{f:10s} wer={res[f]["wer"]:.2f} dur={res[f]["dur"]:.2f}  "{hyp}"', flush=True)
json.dump(res, open(W + '/vo/takes.json', 'w'), ensure_ascii=False, indent=1)
pick = {}
for lid, lang, text in LINES:
    c = [(v['wer'], abs(v['dur'] - np.median([u['dur'] for u in res.values() if u['line'] == lid])), k) for k, v in res.items() if v['line'] == lid]
    if c: pick[lid] = sorted(c)[0][2]
json.dump(pick, open(W + '/vo/pick.json', 'w'), indent=1); print(pick)
