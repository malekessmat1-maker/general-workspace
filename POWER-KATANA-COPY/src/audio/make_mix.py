# VO (placed) + original music (ducked under VO) + client SFX stem -> -14 LUFS, <= -1 dBTP master.
import numpy as np, wave, subprocess, json, os
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SR=48000
def rd(p):
    a=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout
    return np.frombuffer(a,np.float32).reshape(-1,2).copy()
vo=rd('/dev/shm/work/vo-placed.wav'); mu=rd('/dev/shm/work/music.wav'); sf=rd('/dev/shm/work/sfx_stem.wav')
import re
DUR=float(re.search(r'FILM_DUR=([0-9.]+)',open(ROOT+'/src/words.js').read()).group(1)); N=int(DUR*SR)
fit=lambda x: np.pad(x,((0,max(0,N-len(x))),(0,0)))[:N]
vo,mu,sf=fit(vo),fit(mu),fit(sf)
# VO presence: gentle compression via envelope, then duck the music 7 dB under speech (40 ms attack / 250 ms release)
env=np.abs(vo).max(1); a=np.exp(-1/(0.04*SR)); r=np.exp(-1/(0.25*SR))
e=np.zeros(N); v=0.0
blk=240
eb=env.reshape(-1,blk).max(1) if N%blk==0 else np.pad(env,(0,blk-N%blk)).reshape(-1,blk).max(1)
ab=np.exp(-blk/(0.04*SR)); rb=np.exp(-blk/(0.25*SR)); out=np.zeros(len(eb))
for i,x in enumerate(eb):
    v = ab*v+(1-ab)*x if x>v else rb*v+(1-rb)*x; out[i]=v
e=np.repeat(out,blk)[:N]
duck=10**(-7*np.clip(e/0.05,0,1)/20)
mix=vo*1.0+mu*0.42*duck[:,None]+sf*0.9
mix=mix.astype(np.float32)
with wave.open('/dev/shm/work/premix.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(mix/max(1,np.abs(mix).max()),-1,1)*32767).astype('<i2').tobytes())
# two-pass loudnorm to -14 LUFS / -1.5 dBTP target (headroom for AAC)
m=subprocess.run(['ffmpeg','-hide_banner','-i','/dev/shm/work/premix.wav','-af','loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True).stderr
j=json.loads(m[m.rfind('{'):m.rfind('}')+1])
af=f"loudnorm=I=-13.65:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
os.makedirs(ROOT+'/assets/audio',exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','/dev/shm/work/premix.wav','-af',af+',aresample=48000','-ar','48000','-c:a','pcm_s16le',ROOT+'/assets/audio/mix.wav'],check=True)
m=subprocess.run(['ffmpeg','-hide_banner','-i',ROOT+'/assets/audio/mix.wav','-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True).stderr
j=json.loads(m[m.rfind('{'):m.rfind('}')+1]); print('mix', j['input_i'],'LUFS', j['input_tp'],'dBTP')
