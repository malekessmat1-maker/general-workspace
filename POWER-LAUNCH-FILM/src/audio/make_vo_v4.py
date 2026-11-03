#!/usr/bin/env python3
"""v4 narrator: Chatterbox TTS (Resemble AI, MIT), local CPU. Same generic voice identity as v2/v3: zero-shot conditioned ONLY on a SYNTHETIC
reference (v1 Kokoro narrator lines a2_2 + a3_3 = a blend of stock Kokoro voices). No real person's recording. Never a clone.
v4 pushes for a more human read: 4 takes per line spanning more expressive settings (exaggeration 0.5-0.75, lower cfg for natural pacing,
temperature 0.8); selection by pick_vo_v4.py (ASR accuracy + pacing + prosody liveliness + no glitches).
Runtime deps on tmpfs: pip install --target /dev/shm/cbx chatterbox-tts (torch CPU); HF_HOME=/dev/shm/hf."""
import sys, os, json, time
sys.path.insert(0, '/dev/shm/cbx'); os.environ['HF_HOME'] = '/dev/shm/hf'
import torch, torchaudio as ta
torch.set_num_threads(4)
from chatterbox.tts import ChatterboxTTS
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = '/dev/shm/tts/takes4'; os.makedirs(OUT, exist_ok=True)
REF = '/dev/shm/tts/ref_synthetic.wav'
LINES = json.load(open(os.path.join(HERE, 'vo_lines_v4.json')))
SETS = [(0.55, 0.40, 11), (0.68, 0.32, 23), (0.48, 0.45, 37), (0.75, 0.30, 51)]
only = set(sys.argv[1:])
m = ChatterboxTTS.from_pretrained(device='cpu')
m.prepare_conditionals(REF, exaggeration=0.55)
for lid, text in LINES:
    if only and lid not in only: continue
    for k, (ex, cfg, seed) in enumerate(SETS):
        p = f'{OUT}/{lid}_t{k}.wav'
        if os.path.exists(p): continue
        torch.manual_seed(seed); t0 = time.time()
        w = m.generate(text, exaggeration=ex, cfg_weight=cfg, temperature=0.8)
        ta.save(p, w, m.sr); print(lid, k, round(w.shape[1] / m.sr, 2), 's in', round(time.time() - t0, 1), flush=True)
