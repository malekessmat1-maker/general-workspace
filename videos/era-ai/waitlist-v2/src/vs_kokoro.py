#!/usr/bin/env python3
"""Synthesise lines with VoiceStudio's own Kokoro backend: VoiceStudio/backend/services/tts_backend.py :: MLXAudioBackend
(curated model "kokoro" = mlx-community/Kokoro-82M-bf16 @ a71e4d38, Apache-2.0 Kokoro-82M weights by hexgrad), called through
MLXAudioBackend.generate(text, voice=<Kokoro preset id>, language=<iso>, speed=..., seed=...), exactly as VoiceStudio's /generate route does.

Linux note: VoiceStudio gates MLX-Audio behind core.device_caps.mlx_supported() (Apple Silicon only) because mlx-audio is only
*shipped* for mac-ARM. MLX itself now publishes a Linux CPU build (pip `mlx[cpu]`), so here the same backend class runs on the
MLX CPU device. Nothing in VoiceStudio's generation path is replaced: we only skip the platform probe (is_available) and install
the pinned weights into the HF cache the way the Model Catalogue does (snapshot_download at the reviewed revision).
OmniVoice (CC-BY-NC) is never loaded.

usage: venv-vs/bin/python vs_kokoro.py lines.json outdir [takes=3]
lines.json: [[id, lang, voice, speed, text], ...]   -> outdir/<id>_<k>.wav (24 kHz mono), resumable."""
import json, os, sys
VS = '/home/user/tools/era-waitlist-work/VoiceStudio'
WORK = '/home/user/tools/era-v2-work'
os.environ.setdefault('HF_HOME', WORK + '/hf'); os.environ.setdefault('OMNIVOICE_DATA_DIR', WORK + '/vsdata')
os.environ['OMNIVOICE_MLX_AUDIO_MODEL'] = 'kokoro'
sys.path.insert(0, VS + '/backend')
REV = 'a71e4d38b236d968966a2002c4c895dbd12b1c3c'
from huggingface_hub import snapshot_download
snapshot_download('mlx-community/Kokoro-82M-bf16', revision=REV)
import soundfile as sf
from services.tts_backend import MLXAudioBackend
B = MLXAudioBackend()
assert B._curated_key() == 'kokoro', B._model_id
lines = json.load(open(sys.argv[1])); out = sys.argv[2]; N = int(sys.argv[3]) if len(sys.argv) > 3 else 3
os.makedirs(out, exist_ok=True)
for lid, lang, voice, speed, text in lines:
    assert voice in B.PRESET_VOICES, voice
    for k in range(N):
        f = f'{out}/{lid}_{k}.wav'
        if os.path.exists(f): continue
        sp = float(speed) * (1.0, 0.97, 1.03)[k % 3]            # Kokoro is deterministic per (text, voice, speed): vary pace per take
        wav = B.generate(text, voice=voice, language=lang, speed=sp, seed=k)
        sf.write(f + '.tmp.wav', wav.squeeze(0).numpy(), B.sample_rate); os.replace(f + '.tmp.wav', f)
        print('wrote', f, f'{wav.shape[-1] / B.sample_rate:.2f}s', flush=True)
print('VS_DONE')
