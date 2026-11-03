#!/usr/bin/env python3
"""v3 narrator (same engine/voice setup as v2): Chatterbox TTS (Resemble AI, MIT licence), run locally on CPU.
Voice identity: zero-shot conditioned ONLY on a SYNTHETIC reference (the v1 Kokoro narrator lines a2_2 + a3_3, itself a blend of stock
Kokoro voices) -> a generic deep male voice. No recording of any real person is used. Never a clone.
2-3 candidate takes per line (different seed / exaggeration / cfg); selection in pick_vo_v2.py (ASR accuracy + pacing + prosody).
Runtime deps on tmpfs: pip install --target /dev/shm/cbx chatterbox-tts (torch CPU); HF_HOME=/dev/shm/hf."""
import sys, os, json, time
sys.path.insert(0, '/dev/shm/cbx'); os.environ['HF_HOME'] = '/dev/shm/hf'
import torch, torchaudio as ta
torch.set_num_threads(4)
from chatterbox.tts import ChatterboxTTS
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = '/dev/shm/tts/takes3'; os.makedirs(OUT, exist_ok=True)
REF = '/dev/shm/tts/ref_synthetic.wav'
# narration text with natural pause marks (same words as the brief)
LINES = json.load(open(os.path.join(HERE, 'vo_lines_v3.json')))
SETS = [(0.50, 0.45, 11), (0.58, 0.40, 23), (0.45, 0.48, 37)]   # extra sets are only used for lines whose takes were re-generated (a7_1, a8_4); others were already complete with 2-3 takes
only = set(sys.argv[1:])
m = ChatterboxTTS.from_pretrained(device='cpu')
m.prepare_conditionals(REF, exaggeration=0.5)
for lid, text in LINES:
    if only and lid not in only: continue
    for k, (ex, cfg, seed) in enumerate(SETS):
        p = f'{OUT}/{lid}_t{k}.wav'
        if os.path.exists(p): continue
        torch.manual_seed(seed); t0 = time.time()
        w = m.generate(text, exaggeration=ex, cfg_weight=cfg, temperature=0.75)
        ta.save(p, w, m.sr); print(lid, k, round(w.shape[1] / m.sr, 2), 's in', round(time.time() - t0, 1), flush=True)
