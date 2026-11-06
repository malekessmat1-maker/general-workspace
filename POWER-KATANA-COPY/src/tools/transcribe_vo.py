import subprocess, numpy as np, json
from faster_whisper import WhisperModel
p='/home/user/general-workspace/POWER-KATANA-COPY/production/vo/POWER-VO-full.mp3'
a=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar','16000','-'],capture_output=True).stdout
x=np.frombuffer(a,np.float32)
m=WhisperModel('small.en',device='cpu',compute_type='int8',download_root='/dev/shm/wm')
segs,_=m.transcribe(x,word_timestamps=True,beam_size=5,vad_filter=False)
W=[]
for s in segs:
  for w in s.words: W.append((round(w.start,2),round(w.end,2),w.word.strip()))
with open('/dev/shm/work/vo-words.tsv','w') as f:
  for w in W: f.write('%.2f\t%.2f\t%s\n'%w)
print(len(W))
