#!/usr/bin/env python3
"""QC: re-transcribe the FINAL MIX (faster-whisper medium.en, word timestamps) and diff it against the caption words on screen.
Also reports, per caption word, how far its on-screen time is from where the word is heard. -> production/qc_words.md"""
import difflib, json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, '/dev/shm/py'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
from faster_whisper import WhisperModel
C = json.load(open(os.path.join(R, 'production/cues.json'))); src = sys.argv[1] if len(sys.argv) > 1 else SHM + '/audio/mix.wav'
pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('medium.en', device='cpu', compute_type='int8', download_root='/dev/shm/hf', cpu_threads=2)
segs, _ = m.transcribe(pcm, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, beam_size=5)
heard = [(w.word.strip(), w.start) for s in segs for w in s.words]
norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())
cap = [(w['w'], w['t'], n) for n in C['order'] for w in C['clips'][n]['cap']]
a = [norm(w) for w, _, _ in cap]; b = [norm(w) for w, _ in heard]
sm = difflib.SequenceMatcher(None, a, b, autojunk=False); L = ['# Caption words vs. re-transcription of the final mix (medium.en)', '', 'heard: ' + ' '.join(w for w, _ in heard), '']
ok = 0; dts = []
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == 'equal':
        ok += i2 - i1; dts += [cap[i1 + k][1] - heard[j1 + k][1] for k in range(i2 - i1)]
    else: L.append(f"- {tag}: caption {[c[0] for c in cap[i1:i2]]} (clip {cap[i1][2] if i1 < len(cap) else '-'}) vs heard {[h[0] for h in heard[j1:j2]]} at {heard[j1][1] if j1 < len(heard) else 0:.2f}s")
big = [(cap[i1 + k][0], cap[i1 + k][2], round(cap[i1 + k][1] - heard[j1 + k][1], 2)) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag == 'equal' for k in range(i2 - i1) if abs(cap[i1 + k][1] - heard[j1 + k][1]) > 0.25]
L.append('caption words more than 250 ms from the heard word: ' + str(big))
dts = np.array(dts); L.insert(2, f'{ok}/{len(cap)} caption words matched in order; caption time minus heard time: median {np.median(dts) * 1000:.0f} ms, |max| {np.abs(dts).max() * 1000:.0f} ms')
open(os.path.join(R, 'production/qc_words.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
