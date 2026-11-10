#!/usr/bin/env python3
"""Caption timing for v2: every caption word is timed to where that word is HEARD in the assembled dialogue stem
(faster-whisper medium.en word timestamps on /dev/shm/btb/a2/dialogue.wav, then pushed later, never earlier, to the first 10 ms
window where the stem's envelope is actually above the speech floor). build2.py additionally rounds each time UP to a frame.
-> production/v2/captimes.json {clip: [seconds per caption word]}"""
import difflib, json, os, re, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, '/dev/shm/py'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
from faster_whisper import WhisperModel
C = json.load(open(os.path.join(PROD, 'cues.json'))); K = C['clips']
x, sr = sf.read(A2 + 'dialogue.wav'); pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', A2 + 'dialogue.wav', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
m = WhisperModel('medium.en', device='cpu', compute_type='int8', download_root='/dev/shm/hf', cpu_threads=4)
norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower()); out = {}; rep = []
hop = int(0.01 * sr); env = np.sqrt(np.convolve(x ** 2, np.ones(hop * 2) / (hop * 2), 'same')); floor = 10 ** (-38 / 20)
def onset(t, lim):
    i = int(t * sr); j = int(lim * sr)
    while i < j and env[i] < floor: i += hop
    return i / sr
for n in C['order']:
    c = K[n]; toks = [t.strip('*') for t in TEXT[n].replace('/', ' ').split()]
    a0 = max(0, c['t'] - 0.25); seg = np.frombuffer(pcm, np.float32)[int(a0 * 16000):int((c['end'] + 0.25) * 16000)]
    segs, _ = m.transcribe(seg, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, beam_size=5, initial_prompt=' '.join(toks))
    heard = [(w.word.strip(), a0 + w.start, a0 + w.end) for s in segs for w in s.words]
    sm = difflib.SequenceMatcher(None, [norm(t) for t in toks], [norm(h[0]) for h in heard], autojunk=False); ts = [None] * len(toks)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1): ts[i1 + k] = heard[j1 + k][1]
        elif tag == 'replace' and i2 - i1 == j2 - j1:
            for k in range(i2 - i1): ts[i1 + k] = heard[j1 + k][1]
        if tag != 'equal': rep.append(f"{n}: {tag} caption {toks[i1:i2]} vs heard {[h[0] for h in heard[j1:j2]]}")
    for i in range(len(ts)):                                   # unmatched words: sit between their neighbours
        if ts[i] is None:
            prev = ts[i - 1] if i and ts[i - 1] is not None else c['t']; nxt = next((ts[j] for j in range(i + 1, len(ts)) if ts[j] is not None), c['end'] - 0.15); ts[i] = (prev + nxt) / 2 if i else c['t'] + 0.02
    last = c['t']
    for i in range(len(ts)):
        lim = ts[i + 1] if i + 1 < len(ts) and ts[i + 1] else c['end']; t = onset(max(ts[i], c['t'], last), max(lim, ts[i] + 0.3)); ts[i] = round(max(t, last), 3); last = ts[i]
    for w, src_t in ONSET.get(n, {}).items():                     # pinned to the waveform onset in the source
        i = toks.index(w); ts[i] = round(c['t'] + (src_t - c['in']), 3)
    out[n] = ts
json.dump(out, open(os.path.join(PROD, 'captimes.json'), 'w'), indent=1); print('captimes ok;', len(rep), 'alignment notes'); print('\n'.join(rep))
