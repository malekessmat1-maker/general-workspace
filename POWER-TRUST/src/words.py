#!/usr/bin/env python3
"""Word timings (faster-whisper) for a file -> json. usage: words.py in.mp3 out.json   (run with PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf from /tmp)"""
import sys, json, subprocess, numpy as np
from faster_whisper import WhisperModel
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else 'small.en', device='cpu', compute_type='int8')
segs, info = m.transcribe(a, word_timestamps=True, vad_filter=False, language='en')
out = []
for s in segs:
    print(f'[{s.start:.2f}-{s.end:.2f}] nsp={s.no_speech_prob:.2f} lp={s.avg_logprob:.2f} {s.text}')
    for w in s.words: out.append([w.word.strip(), round(w.start, 3), round(w.end, 3), round(w.probability, 2)])
json.dump(out, open(sys.argv[2], 'w'))
