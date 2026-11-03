#!/usr/bin/env python3
"""AI narrator VO (generic synthetic voice; NOT a clone of the client or any real person).
Kokoro-82M (Apache-2.0) via kokoro-onnx, quantised ONNX weights from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX.
Voice = a blend of two stock Kokoro voices (am_onyx 60% + am_michael 40%): deep, calm, unhurried. speed 0.80.
Raw lines -> production/voiceover/ai-narrator/lines/raw_<id>.wav (24 kHz).  Processing (EQ/de-ess/comp/room) happens in process_vo.sh.
Runtime deps live on tmpfs (disk is nearly full): pip install --target /dev/shm/pylib kokoro-onnx ; model+voices in /dev/shm/kokoro."""
import sys, os, json, wave
sys.path.insert(0, '/dev/shm/pylib')
import numpy as np
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'production/voiceover/ai-narrator/lines'); os.makedirs(OUT, exist_ok=True)
D = '/dev/shm/kokoro/'
def ld(v): return np.fromfile(D + v + '.bin', dtype=np.float32).reshape(-1, 1, 256)
blend = 0.6 * ld('am_onyx') + 0.4 * ld('am_michael')
np.savez(D + 'voices_power.npz', narrator=blend)
k = Kokoro(D + 'model.onnx', D + 'voices_power.npz')
lines = json.load(open(os.path.join(HERE, 'vo_lines.json')))
only = sys.argv[1:] 
meta = {}
for lid, text in lines:
    if only and lid not in only: continue
    a, sr = k.create(text, voice='narrator', speed=0.8, lang='en-us')
    a = np.asarray(a, dtype=np.float32)
    # trim leading/trailing silence (keep 60 ms head, 250 ms tail)
    env = np.abs(a) > 0.01; idx = np.where(env)[0]
    s = max(0, idx[0] - int(0.06 * sr)); e = min(len(a), idx[-1] + int(0.25 * sr)); a = a[s:e]
    a = a / max(1e-6, np.abs(a).max()) * 0.89
    w = wave.open(os.path.join(OUT, f'raw_{lid}.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((a * 32767).astype('<i2').tobytes()); w.close()
    meta[lid] = round(len(a) / sr, 3); print(lid, meta[lid], text)
if not only: json.dump(meta, open(os.path.join(OUT, 'durations.json'), 'w'), indent=1)
