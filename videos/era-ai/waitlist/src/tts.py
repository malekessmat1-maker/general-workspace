#!/usr/bin/env python3
"""Cloned founder voice with Chatterbox (Resemble AI, MIT licence; weights ResembleAI/chatterbox, MIT).
English lines: ChatterboxTTS (English model). Arabic/Spanish: ChatterboxMultilingualTTS. Same 14 s reference for both.
Writes <work>/vo/takes/<id>_<seed>.wav; resumable (skips takes that exist). usage: tts.py [takes=3]
Run with the work venv: /home/user/tools/era-waitlist-work/venv-tts/bin/python tts.py"""
import json, os, sys, torch, torchaudio
W = '/home/user/tools/era-waitlist-work'; REF = W + '/vo/ref.wav'; OUT = W + '/vo/takes'; os.makedirs(OUT, exist_ok=True)
torch.set_num_threads(4)
LINES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vo_lines.json')))
N = int(sys.argv[1]) if len(sys.argv) > 1 else 3
only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
en = mtl = None
for lid, lang, text in LINES:
    if only and lid not in only: continue
    for seed in range(N):
        f = f'{OUT}/{lid}_{seed}.wav'
        if os.path.exists(f): continue
        torch.manual_seed(seed * 7 + 1)
        if lang == 'en':
            if en is None:
                from chatterbox.tts import ChatterboxTTS; en = ChatterboxTTS.from_pretrained(device='cpu')
            wav = en.generate(text, audio_prompt_path=REF, exaggeration=0.6, cfg_weight=0.45, temperature=0.75); sr = en.sr
        else:
            if mtl is None:
                from chatterbox.mtl_tts import ChatterboxMultilingualTTS; mtl = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
            wav = mtl.generate(text, language_id=lang, audio_prompt_path=REF, exaggeration=0.55, cfg_weight=0.5, temperature=0.75); sr = mtl.sr
        torchaudio.save(f, wav, sr); print('wrote', f, flush=True)
print('TTS_DONE')
