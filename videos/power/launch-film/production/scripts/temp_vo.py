# TEMP GUIDE VOICE ONLY (timing placeholder, not the founder's voice). Kokoro-82M, run locally.
import json, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from kokoro_onnx import Kokoro
k = Kokoro('/home/user/launch/kokoro/kokoro-v1.0.onnx', '/home/user/launch/kokoro/voices-v1.0.bin')
L = json.load(open('production/scripts/vo_script.json')); DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 160
out = np.zeros(int(DUR * 48000)); rep = []
for l in L:
    s, sr = k.create(l['text'], voice='am_michael', speed=.92, lang='en-us'); s = resample_poly(s, 48000, sr)
    sf.write(f"production/voiceover/temp-guide/{l['id']}.wav", s, 48000); d = len(s) / 48000; l['dur'] = round(d, 2)
    i = int(l['at'] * 48000); out[i:i + len(s)] += s[:len(out) - i]; rep.append(f"{l['id']} {l['at']:6.1f} {d:5.2f} -> {l['at'] + d:6.1f}  {l['text']}")
out /= np.abs(out).max() / .7
sf.write('production/voiceover/temp-guide/TEMP_GUIDE_VO_FULL.wav', np.stack([out, out], 1), 48000, subtype='PCM_16')
json.dump(L, open('production/scripts/vo_timing.json', 'w'), indent=1); print('\n'.join(rep))
