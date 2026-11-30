#!/usr/bin/env python3
"""Caption-early check on the FINAL audio: faster-whisper word timings of each phrase (in its language) vs the frame each caption word
is first drawn. A word is "early" if it is drawn before whisper says it starts. Run with the TTS venv python. usage: caption_check.py export.mp4"""
import json, sys, subprocess, re, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__file__)); from config import *
from faster_whisper import WhisperModel
C = json.load(open(CUES)); a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4); early = 0; total = 0; log = []
norm = lambda s: {'10': 'ten', '1': 'one'}.get(re.sub(r'[^\w]', '', s.lower()), re.sub(r'[^\w]', '', s.lower()))
for c in C['CAPS']:
    t0 = c['words'][0]['on'] - .35; t1 = c['words'][-1]['end'] + .5; seg = a[int(t0 * 16000):int(t1 * 16000)]
    r, _ = m.transcribe(seg, language=c['lang'], word_timestamps=True, beam_size=5, initial_prompt='Era AI.' if c['lang'] == 'en' else None)
    ws = [(w.word.strip(), t0 + w.start) for s in r for w in s.words]
    if c['lang'] != 'en':                       # whole line drawn at once: compare with the first spoken word
        total += 1; d = c['show'] - ws[0][1] if ws else 0; e = d < 0; early += e; log.append(f"{c['id']:4s} line drawn {c['show']:.3f}  first word {ws[0][1] if ws else -1:.3f}  {d * 1000:+.0f} ms {'EARLY' if e else ''}"); continue
    j = 0
    for cw in c['words']:
        total += 1; k = next((i for i in range(j, len(ws)) if norm(ws[i][0]) == norm(cw['w'])), None)
        if k is None: log.append(f"{c['id']:4s} {cw['w']:12s} not matched in final transcript"); continue
        j = k + 1; d = cw['show'] - ws[k][1]; e = d < 0; early += e; log.append(f"{c['id']:4s} {cw['w']:12s} drawn {cw['show']:.3f}  spoken {ws[k][1]:.3f}  {d * 1000:+.0f} ms {'EARLY' if e else ''}")
log.append(f'caption-early check: {early} early of {total} caption units'); print('\n'.join(log)); open(FILM + '/notes/caption-check-v3.txt', 'w').write('\n'.join(log) + '\n')
