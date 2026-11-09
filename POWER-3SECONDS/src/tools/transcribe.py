#!/usr/bin/env python3
"""VO -> production/words.json (faster-whisper small.en, word timestamps).
Run: PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf python3 src/tools/transcribe.py"""
import json, os, subprocess
import numpy as np
from faster_whisper import WhisperModel
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
vo = os.path.join(R, 'production/vo/POWER-3S-VO.mp3')
pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', vo, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
audio = np.frombuffer(pcm, np.float32)
m = WhisperModel('small.en', device='cpu', compute_type='int8')
segs, _ = m.transcribe(audio, word_timestamps=True, beam_size=5, initial_prompt='POWER. powerstudios dot online.')
words = []
for s in segs:
    for w in s.words:
        words.append({'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)})
json.dump(words, open(os.path.join(R, 'production/words.json'), 'w'), indent=0)
for w in words: print(f"{w['s']:6.2f} {w['e']:6.2f} {w['w']}")
