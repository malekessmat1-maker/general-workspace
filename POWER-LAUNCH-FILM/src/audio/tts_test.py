import sys, wave
sys.path.insert(0, '/dev/shm/pylib')
import numpy as np
def wwrite(p,a,sr):
    w=wave.open(p,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes());w.close()
from kokoro_onnx import Kokoro
D='/dev/shm/kokoro/'
vs = ['am_onyx','am_michael','bm_george','bm_lewis','am_adam','bm_daniel','am_fenrir','am_eric']
np.savez(D+'voices.npz', **{v: np.fromfile(D+v+'.bin', dtype=np.float32).reshape(-1,1,256) for v in vs})
k = Kokoro(D+'model.onnx', D+'voices.npz')
line = "Funny how the world remembers the names. The companies. The success."
for v in vs:
    lang = 'en-gb' if v.startswith('b') else 'en-us'
    a, sr = k.create(line, voice=v, speed=0.9, lang=lang)
    wwrite(f'/dev/shm/kokoro/test_{v}.wav', a, sr); print(v, sr, len(a)/sr)
