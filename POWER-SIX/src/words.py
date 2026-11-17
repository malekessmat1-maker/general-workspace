#!/usr/bin/env python3
"""Word timings (faster-whisper small.en) for VO.mp3 -> production/words.json. Run from /tmp with PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf."""
import json, os, subprocess
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from faster_whisper import WhisperModel
m = WhisperModel('small.en', device='cpu', compute_type='int8', download_root='/dev/shm/whisper')
P = ("Every video that stops you went through six stages. Watch all six. It starts as nothing. An idea. A hook. A script. Then the footage. Cut for the long watch. "
     "Cut again, for the scroll. Then it moves. Type. Motion. 3D. Then a plan. What to post, and when. Then it's out there. Posted. Seen. Six stages. One studio. "
     "All leading to one letter. We're POWER. Content that commands attention. powerstudios dot online.")
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', R + '/production/vo/VO.mp3', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
segs, _ = m.transcribe(a, word_timestamps=True, vad_filter=False, beam_size=5, initial_prompt=P)
out = {'vo': [{'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)} for s in segs for w in s.words]}
print(' '.join(f"{w['w']}[{w['s']}-{w['e']}]" for w in out['vo']))
json.dump(out, open(R + '/production/words.json', 'w'), indent=0)
