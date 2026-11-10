#!/usr/bin/env python3
"""v2 QC: re-transcribe an export's audio (faster-whisper medium.en, word timestamps) and compare with the caption words and the
times they appear on screen (production/v2/caption_times.json, written by build2.py). Reports matched words and the largest
caption lead (caption on screen before the word is heard). -> production/v2/qc_words.md"""
import difflib, json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, '/dev/shm/py'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
from faster_whisper import WhisperModel
C = json.load(open(os.path.join(PROD, 'cues.json'))); CT = json.load(open(os.path.join(PROD, 'caption_times.json'))); src = sys.argv[1]
pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('medium.en', device='cpu', compute_type='int8', download_root='/dev/shm/hf', cpu_threads=2)
norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower()); L = [f'# v2 caption words vs. re-transcription of {os.path.basename(src)} (medium.en)', '']; ok = tot = 0; leads = []; full = []
for n in C['order']:
    c = C['clips'][n]; cap = CT[n]; a0 = max(0, c['t'] - 0.3); seg = pcm[int(a0 * 16000):int((c['end'] + 0.3) * 16000)]
    segs, _ = m.transcribe(seg, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, beam_size=5)
    heard = [(w.word.strip(), a0 + w.start) for s in segs for w in s.words]; full.append(' '.join(h[0] for h in heard))
    sm = difflib.SequenceMatcher(None, [norm(w) for w, _ in cap], [norm(h[0]) for h in heard], autojunk=False); tot += len(cap)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            ok += i2 - i1; leads += [(heard[j1 + k][1] - cap[i1 + k][1], cap[i1 + k][0], n) for k in range(i2 - i1)]
        else: L.append(f"- {n}: {tag}: caption {[w for w, _ in cap[i1:i2]]} vs heard {[h[0] for h in heard[j1:j2]]}")
lead = sorted(leads, reverse=True)[:5]; late = sorted(leads)[:3]
L.insert(2, f'{ok}/{tot} caption words matched in order. Caption lead (heard time minus on-screen time; positive = caption early): max {max(0, lead[0][0]) * 1000:.0f} ms '
            f'(largest: {[(w, n, round(d * 1000)) for d, w, n in lead]}); captions later than heard by at most {-late[0][0] * 1000:.0f} ms ({[(w, n, round(-d * 1000)) for d, w, n in late]}).')
L.insert(3, 'heard: ' + ' | '.join(full)); L.insert(4, '')
open(os.path.join(PROD, 'qc_words.md' if '16x9' in src else 'qc_words-9x16.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
