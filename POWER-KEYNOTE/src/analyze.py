#!/usr/bin/env python3
"""Attention Pro keynote: VO word timings (faster-whisper + waveform onsets), music vocal check, tempo/bar grid/energy. Writes production/words.json, production/music.json.
run from /tmp: PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf python3 analyze.py"""
import subprocess, numpy as np, json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def dec(p, sr=16000):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
from faster_whisper import WhisperModel
m = WhisperModel('small.en' if '--small' in sys.argv else 'base.en', device='cpu', compute_type='int8')
vo = dec(R + '/production/vo/VO.mp3')
segs, _ = m.transcribe(vo, word_timestamps=True, vad_filter=False)
W = []
env = np.sqrt(np.convolve(vo ** 2, np.ones(160) / 160, 'same'))
thr = 0.02 * env.max()
for s in segs:
    for w in s.words:
        # refine onset: search +-0.12 s around whisper start for the energy rise after a quiet gap
        a = int(max(0, w.start - 0.15) * 16000); b = int((w.start + 0.12) * 16000); seg = env[a:b]
        quiet = np.where(seg < thr)[0]; on = w.start
        if len(quiet): on = (a + quiet[-1]) / 16000
        W.append({'w': w.word.strip(), 's': round(float(w.start), 3), 'e': round(float(w.end), 3), 'on': round(float(on), 3)})
json.dump(W, open(R + '/production/words.json', 'w'), indent=0)
for w in W: print(w)
print('VO dur', len(vo) / 16000, 'first sound above thr at', np.argmax(env > thr) / 16000)
mu = dec(R + '/production/audio/music_keynote.mp3')
segs, info = m.transcribe(mu, word_timestamps=False, vad_filter=False)
print('MUSIC whisper:', [(round(s.start, 1), s.text, round(s.no_speech_prob, 2), round(s.avg_logprob, 2)) for s in segs])
# tempo: onset-envelope autocorrelation at 22.05k
x = dec(R + '/production/audio/music_keynote.mp3', 22050); hop = 256; n = len(x) // hop
import numpy.fft as F
win = np.hanning(1024); S = np.array([np.abs(F.rfft(x[i * hop:i * hop + 1024] * win)) for i in range(n - 4)])
flux = np.maximum(0, np.diff(np.log1p(50 * S), axis=0)).sum(1); flux -= flux.mean(); fr = 22050 / hop
ac = np.correlate(flux, flux, 'full')[len(flux) - 1:]
best = max(np.arange(100, 150, 0.01), key=lambda bpm: sum(ac[int(round(k * 60 / bpm * fr))] for k in (1, 2, 4, 8, 16)))
per = 60 / best
# phase: maximise flux at beat positions; bar phase by low-band energy
t = np.arange(len(flux)) / fr
def score(ph, p): idx = np.round((ph + np.arange(0, (t[-1] - ph) / p - 1) * p) * fr).astype(int); return flux[idx[idx < len(flux)]].mean()
ph = max(np.arange(0, per, 0.002), key=lambda q: score(q, per))
low = S[:, :8].sum(1); lowf = np.maximum(0, np.diff(low))
bars = [(k, float(np.mean([lowf[int(round((ph + (k + 4 * j) * per) * fr)) - 2:int(round((ph + (k + 4 * j) * per) * fr)) + 3].max() for j in range(2, int((t[-1] - ph) / per / 4) - 1)]))) for k in range(4)]
rms = [float(np.sqrt(np.mean(x[int(i * 22050):int((i + 1) * 22050)] ** 2))) for i in range(int(len(x) / 22050))]
print('BPM', best, 'period', per, 'phase', ph, 'bar-phase scores', bars)
print('RMS per second dB:', [round(20 * np.log10(r + 1e-9), 1) for r in rms])
hi = S[:, 200:].sum(1); print('HF per 2s:', [round(float(hi[int(i * fr):int((i + 2) * fr)].mean()), 1) for i in range(0, int(t[-1]), 2)])
print('LOW per 2s:', [round(float(low[int(i * fr):int((i + 2) * fr)].mean()), 1) for i in range(0, int(t[-1]), 2)])
json.dump({'bpm': float(best), 'beat': float(per), 'phase': float(ph), 'dur': len(x) / 22050, 'rms': rms}, open(R + '/production/music.json', 'w'))
