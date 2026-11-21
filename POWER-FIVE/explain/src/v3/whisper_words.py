import sys, json, subprocess, numpy as np
from faster_whisper import WhisperModel
f, out, model = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 'small.en')
m = WhisperModel(model, device='cpu', compute_type='int8', cpu_threads=4)
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', '0', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
segs, _ = m.transcribe(a, word_timestamps=True, beam_size=5, language='en', condition_on_previous_text=False)
W = []
for s in segs:
    for w in s.words: W.append(dict(w=w.word.strip(), s=round(w.start, 3), e=round(w.end, 3), p=round(w.probability, 3)))
json.dump(W, open(out, 'w'), indent=0); print(len(W), 'words'); print(' '.join(f"{x['w']}[{x['s']:.2f}]" for x in W))
