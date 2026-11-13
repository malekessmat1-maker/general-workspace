#!/usr/bin/env python3
"""Word timings (faster-whisper small.en) for VO.mp3 and the decoy line -> production/words.json. Needs PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf."""
import json, os, subprocess
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from faster_whisper import WhisperModel
m = WhisperModel('small.en', device='cpu', compute_type='int8', download_root='/dev/shm/whisper')
out = {}
for key, f, prompt in (('vo', 'production/vo/VO.mp3', "You've seen this one. Same hook. Same music. Same promise. Curiosity. Recognition. Meaning. We're POWER. powerstudios dot online."),
                       ('decoy', 'production/vo/decoy-announcer.mp3', 'Introducing the future of everything you love. Reimagined.')):
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(R, f), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
    segs, _ = m.transcribe(a, word_timestamps=True, vad_filter=False, beam_size=5, initial_prompt=prompt)
    out[key] = [{'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)} for s in segs for w in s.words]
    print(key, ' '.join(f"{w['w']}[{w['s']}-{w['e']}]" for w in out[key]))
json.dump(out, open(os.path.join(R, 'production/words.json'), 'w'), indent=0)
