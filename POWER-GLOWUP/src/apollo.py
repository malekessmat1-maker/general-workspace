# Apollo 11 (NASA, public domain): "That's one small step for man ... One giant leap for mankind."
# Two takes of the one transmission, the ~3 s pause between the halves shortened to ~1.3 s; level only + gentle denoise (afftdn).
import subprocess, json, os, numpy as np, soundfile as sf
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=ROOT+'/production/audio/apollo/smallstep.mp3'; OUT='/dev/shm/glow/audio'; os.makedirs(OUT,exist_ok=True)
a=subprocess.run(['ffmpeg','-v','error','-i',SRC,'-af','afftdn=nr=6:nf=-40','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout
x=np.frombuffer(a,np.float32); sr=48000
s1=x[int(3.95*sr):int(6.75*sr)]; s2=x[int(9.35*sr):int(12.25*sr)]
G2=3.75; y=np.zeros(int((G2+len(s2)/sr)*sr),np.float32); y[:len(s1)]=s1; y[int(G2*sr):int(G2*sr)+len(s2)]=s2
fade=int(0.02*sr); y[:fade]*=np.linspace(0,1,fade); y[-fade:]*=np.linspace(1,0,fade)
sf.write(OUT+'/apollo.wav',y,sr)
W1=[("That's",4.16),('one',4.52),('small',4.78),('step',5.34),('for',5.76),('man.',6.08)]; W2=[('One',9.54),('giant',10.22),('leap',10.90),('for',11.18),('mankind.',11.56)]
words=[(w,round(s-3.95+0.06,3)) for w,s in W1]+[(w,round(s-9.35+G2+0.06,3)) for w,s in W2]
json.dump({'film_words':words,'dur':round(len(y)/sr,3)},open(ROOT+'/production/apollo.json','w'))
print(words,len(y)/sr)
