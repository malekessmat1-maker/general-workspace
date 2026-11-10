#!/usr/bin/env python3
"""Word timings of the VO take (faster-whisper small.en) -> production/words.json. Needs PYTHONPATH=/dev/shm/py."""
import json, os, subprocess, sys
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(R, 'src'))
from config import VO
from faster_whisper import WhisperModel
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', VO, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
                                 capture_output=True).stdout, np.float32)
m = WhisperModel('small.en', device='cpu', compute_type='int8', download_root='/dev/shm/whisper')
segs, _ = m.transcribe(a, word_timestamps=True, vad_filter=False, beam_size=5,
                       initial_prompt="We don't do everything. No websites. No ad buying. No logos. We make video. Every cut, on the frame. This is POWER. powerstudios dot online.")
W = [{'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)} for s in segs for w in s.words]
json.dump({'vo': os.path.relpath(VO, R), 'words': W}, open(os.path.join(R, 'production/words.json'), 'w'), indent=0)
print(' '.join(f"{w['w']}[{w['s']}-{w['e']}]" for w in W))
