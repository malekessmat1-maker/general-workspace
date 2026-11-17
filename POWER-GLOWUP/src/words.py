# Word timings of the hero clips' speech (faster-whisper). Run from /tmp with PYTHONPATH=/dev/shm/py HF_HOME=/dev/shm/hf
import subprocess, numpy as np, json, os, sys
from faster_whisper import WhisperModel
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P=ROOT+'/../POWER-LAUNCH-FILM/assets/portfolio/'
m=WhisperModel('small.en',device='cpu',compute_type='int8')
out={}
for name in sys.argv[1:] or ['level-medium-full','level-complex-full','iman-luxury-full']:
    a=subprocess.run(['ffmpeg','-v','error','-i',P+name+'.mp4','-t','20','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(a,np.float32)
    segs,_=m.transcribe(x,word_timestamps=True,language='en',beam_size=5)
    w=[(round(t.start,3),round(t.end,3),t.word.strip()) for s in segs for t in s.words]
    out[name]=w
    print(name, ' '.join(f'{a:.2f}:{c}' for a,b,c in w))
json.dump(out,open(ROOT+'/production/words.json','w'),indent=0)
