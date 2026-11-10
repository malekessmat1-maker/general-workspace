#!/usr/bin/env python3
"""Caption early/late table for v3: on-screen time of each caption word vs (a) the word as heard in a re-transcription of the export
and (b) for the pinned words, the waveform onset. -> production/v3/qc_captions.md"""
import difflib, json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, '/dev/shm/py'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit3 import *
from faster_whisper import WhisperModel
C = json.load(open(os.path.join(PROD, 'cues.json'))); CT = json.load(open(os.path.join(PROD, 'caption_times.json'))); src = sys.argv[1]
pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('medium.en', device='cpu', compute_type='int8', download_root='/dev/shm/hf', cpu_threads=2); norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())
rows = []; ok = tot = 0; notes = []
for n in C['order']:
    c = C['clips'][n]; cap = CT[n]; a0 = max(0, c['t'] - 0.3); seg = pcm[int(a0 * 16000):int((c['end'] + 0.3) * 16000)]
    segs, _ = m.transcribe(seg, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, beam_size=5); heard = [(w.word.strip(), a0 + w.start) for s in segs for w in s.words]
    sm = difflib.SequenceMatcher(None, [norm(w) for w, _ in cap], [norm(h[0]) for h in heard], autojunk=False); tot += len(cap)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            ok += i2 - i1; rows += [(n, cap[i1 + k][0], cap[i1 + k][1], heard[j1 + k][1]) for k in range(i2 - i1)]
        else: notes.append(f"- {n}: {tag}: caption {[w for w, _ in cap[i1:i2]]} vs heard {[h[0] for h in heard[j1:j2]]}")
d = np.array([(t - h) * 1000 for _, _, t, h in rows]); L = ['# v3 captions: on-screen time vs heard', '', f'{ok}/{tot} caption words matched in order ({os.path.basename(src)}, medium.en).',
     f'Caption minus heard (ms; negative = caption early): min {d.min():.0f}, median {np.median(d):.0f}, max {d.max():.0f}. Words early: {int((d < 0).sum())}.', '', *notes, '',
     '## Pinned words (waveform onset from the source envelope)', '', '| word | clip | waveform onset (trailer s) | caption on screen (s) | frames after onset |', '|---|---|---:|---:|---:|']
for n, ws in ONSET.items():
    for w, st in ws.items():
        c = C['clips'][n]; on = c['t'] + st - c['in']; ct = [t for ww, t in CT[n] if ww == w][0]; L.append(f'| {w} | {n} | {on:.3f} | {ct:.3f} | {(ct - on) * 30:.1f} |')
L += ['', '## Ten latest captions vs the re-transcription', '', '| word | clip | caption (s) | heard (s) | late by (ms) |', '|---|---|---:|---:|---:|'] + [f'| {w} | {n} | {t:.2f} | {h:.2f} | {(t - h) * 1000:.0f} |' for n, w, t, h in sorted(rows, key=lambda r: r[3] - r[2])[:10]]
open(os.path.join(PROD, 'qc_captions.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
