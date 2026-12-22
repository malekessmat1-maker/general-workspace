"""python3 meter.py FILM : loudness every half second against the shots, plus the level jump at each hit."""
import sys,importlib,numpy as np,soundfile as sf
for f in sys.argv[1:]:
    sys.argv=[f,'end']; m=importlib.import_module(f); x,r=sf.read(f'/home/user/supakoto/r4/out/snd/{f}.wav'); x=x.mean(1) if x.ndim>1 else x; h=r//2
    d=[20*np.log10(np.sqrt((x[i:i+h]**2).mean())+1e-6) for i in range(0,len(x)-h,h)]; T=sorted((v,k) for k,v in m.T.items())+[(m.E0,'END')]
    print(f,'peak %.2f'%abs(x).max(),' '.join(''.join(f'[{k}]' for v,k in T if i*.5<=v<i*.5+.5)+'%d'%-a for i,a in enumerate(d)))
