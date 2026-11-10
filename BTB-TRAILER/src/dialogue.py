#!/usr/bin/env python3
"""Dialogue spine. Each clip: cut from the source on the word boundaries in edit.py, high-pass, light broadband noise reduction
(studio room tone; gentler on the outdoor intro, whose bed is the intro's own music), gentle compression, level-matched to the
same active-speech RMS, de-clicked with short raised-cosine fades, placed on the trailer timeline -> /dev/shm/btb/audio/dialogue.wav"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
C = json.load(open(os.environ.get('BTB_CUES', os.path.join(R, 'production/cues.json')))); SR = 48000; A = SHM + '/audio/'; os.makedirs(A, exist_ok=True); OUT = os.environ.get('BTB_AUDIO', A); os.makedirs(OUT, exist_ok=True)
for k, v in (('ep', EP), ('intro', INTRO)):
    if not os.path.exists(A + k + '.wav'): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', v, '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', A + k + '.wav'], check=True)
FX = {'ep': 'highpass=f=85,afftdn=nr=10:nf=-45:tn=1,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=120:makeup=1',
      'intro': 'highpass=f=95,afftdn=nr=5:nf=-48,acompressor=threshold=-24dB:ratio=2.5:attack=8:release=120:makeup=1'}
TARGET = {'laugh': -27.0}; out = np.zeros(int(C['D'] * SR) + SR); rep = []
for n in C['order']:
    c = C['clips'][n]; pre, post = 1.2, 0.5
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f"{c['in'] - pre:.3f}", '-t', f"{c['d'] + pre + post:.3f}", '-i', A + c['src'] + '.wav', '-af', FX[c['src']], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)[int(pre * SR):int(pre * SR) + int(round(c['d'] * SR))].copy()
    e = np.sqrt(np.convolve(x ** 2, np.ones(960) / 960, 'same')); act = e > 10 ** (-38 / 20)
    rms = 20 * np.log10(np.sqrt((x[act] ** 2).mean()) + 1e-9); x *= 10 ** ((TARGET.get(n, -20.0) - rms) / 20)
    fi, fo = int(0.018 * SR), int((0.11 if n == 'ask' else 0.045) * SR)
    x[:fi] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, fi)); x[-fo:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, fo))
    s = int(round(c['t'] * SR)); out[s:s + len(x)] += x
    edge = lambda seg: round(20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9), 1)
    rep.append(f"{n:8s} t={c['t']:6.2f} src {c['in']:8.2f}-{c['out']:8.2f} gain-matched from {rms:6.1f} dB | first 20 ms {edge(x[:960])} dB, last 20 ms {edge(x[-960:])} dB, peak {20 * np.log10(np.abs(x).max()):.1f}")
sf.write(OUT + 'dialogue.wav', out[:int(C['D'] * SR)].astype(np.float32), SR, subtype='PCM_24'); print('\n'.join(rep))
