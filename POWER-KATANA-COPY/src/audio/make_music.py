# Original synthesised beat (no samples): 120 BPM, A minor, sections follow the film's structure.
import numpy as np, wave, json, re, os
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SR=48000; DUR=95.4; N=int(SR*DUR); BEAT=0.5; T0=0.80
rng=np.random.default_rng(3)
L=np.zeros(N); R=np.zeros(N)
def add(sig,t,g=1.0,pan=0.0):
    i=int(t*SR)
    if i>=N or i+len(sig)<=0: return
    s=sig[:max(0,N-i)]; 
    L[i:i+len(s)]+=s*g*(1-pan)*0.5*2**0.5*0.71; R[i:i+len(s)]+=s*g*(1+pan)*0.5*2**0.5*0.71
tt=lambda d: np.arange(int(d*SR))/SR
def kick(): t=tt(0.45); f=48+110*np.exp(-t*28); ph=2*np.pi*np.cumsum(f)/SR; return np.sin(ph)*np.exp(-t*7)*1.0+np.sin(ph*2)*np.exp(-t*30)*0.15
def clap():
    t=tt(0.3); n=rng.standard_normal(len(t)); env=np.exp(-t*22)+0.6*np.exp(-np.maximum(0,t-0.012)*30)*(t>0.012)
    b=np.convolve(n,np.ones(6)/6,'same'); return (n-b)*env*0.5
def hat(o=False):
    t=tt(0.25 if o else 0.06); n=rng.standard_normal(len(t)); n=n-np.convolve(n,np.ones(3)/3,'same'); return n*np.exp(-t*(14 if o else 70))*0.22
def bass(f,d):
    t=tt(d); ph=2*np.pi*f*t; s=np.sin(ph)+0.35*np.sin(2*ph)+0.18*np.tanh(3*np.sin(ph)); env=np.minimum(1,t/0.005)*np.exp(-t*2.2)*np.minimum(1,(d-t)/0.02)
    return s*env*0.42
def stab(fs,d=0.35):
    t=tt(d); s=sum(np.sign(np.sin(2*np.pi*f*t))*0.3+((2*f*t)%2-1)*0.5 for f in fs)/len(fs)
    s=np.convolve(s,np.ones(8)/8,'same'); return s*np.exp(-t*7)*0.28
def boom(d=2.2):
    t=tt(d); f=30+70*np.exp(-t*6); s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*1.6); n=rng.standard_normal(len(t)); n=np.convolve(n,np.ones(40)/40,'same')*np.exp(-t*4)*2
    return (s+n)*0.9
def riser(d):
    t=tt(d); n=rng.standard_normal(len(t)); out=np.zeros_like(n); k=1+(1-t/d)*60
    # moving lowpass via block averaging
    for i in range(0,len(n),2400):
        w=int(k[i]); out[i:i+2400]=np.convolve(n,np.ones(w)/w,'same')[i:i+2400]
    return out*(t/d)**2*0.35
def pad(fs,d):
    t=tt(d); s=sum(np.sin(2*np.pi*f*t+np.sin(2*np.pi*0.3*t)*0.5)+0.4*np.sin(2*np.pi*f*2.003*t) for f in fs)/len(fs)
    return s*np.minimum(1,t/1.2)*np.minimum(1,(d-t)/1.0)*0.22
# progression (A minor): Am F C G, one chord per bar (4 beats)
ROOTS=[55.0,43.65,65.41,49.0]; CH=[[220,261.6,329.6],[174.6,220,261.6],[261.6,329.6,392],[196,246.9,293.7]]
s=json.loads(re.search(r'VO_WORDS=(.*?);\n',open(ROOT+'/src/words.js').read()).group(1))
def word(w,after=0):
    for a,b,c in s:
        if a>=after-0.01 and re.sub(r"[^a-z']","",c.lower())==w: return a
tAre=word('are',40); tThink=word('think',tAre); tHere=word('here',tThink); tFu=word('fuck',60); tOut=word("that's",80)
END=91.8
# section intensity per beat time: 0 none, 1 light, 2 half-time, 3 full, 4 full+stabs
def sect(t):
    if t<T0: return 0
    if t<tAre-0.1: return 3
    if t<tThink-0.5: return 4
    if t<tHere-0.1: return 2
    if t<tFu: return 4
    if t<tFu+3.6: return 0
    if t<tOut-0.05: return 1
    if t<END: return 3
    return 0
K,Cl,H,Ho=kick(),clap(),hat(),hat(True)
nb=int((DUR-T0)/BEAT)+1
for b in range(nb):
    t=T0+b*BEAT; S=sect(t); bar=(b//4)%4; pos=b%4
    if S==0: continue
    if S in (3,4,1) or (S==2 and pos in (0,2)): add(K,t,0.95 if S!=1 else 0.75)
    if S in (3,4) and pos in (1,3): add(Cl,t,0.8,0.05)
    if S==2 and pos==2: add(Cl,t,0.7)
    for e in range(2):
        th=t+e*BEAT/2
        if S>=3 or S==1: add(H if e==0 else Ho if (S==4 and pos==3) else H,th+0.0,0.8 if e else 0.5,0.3)
        if S==2 and e==1: add(H,th,0.5,0.3)
    for e in range(2):
        if S>=1: add(bass(ROOTS[bar]*(2 if e==1 else 1),BEAT/2-0.01),t+e*BEAT/2,0.9 if S>1 else 0.6)
    if S==4 and pos in (0,) : add(stab(CH[bar]),t,0.9,-0.2)
    if S==4 and pos==2 and b%8==6: add(stab(CH[bar]),t+0.25,0.7,0.2)
    if S==1 and pos==0: add(pad(CH[bar],BEAT*4),t,0.8)
# booms on the big hits (film structure), risers into drops
for t in [0.80,tAre,tHere,tFu,END]: add(boom(),t,0.9 if t!=END else 1.1)
for t,d in [(0.80,0.8),(tAre,1.2),(tHere,1.5),(tFu,2.0),(tOut,1.5)]: add(riser(d),t-d,1.0)
add(pad([110,164.8,220],4.0),tFu+0.1,1.0)
add(pad([130.8,196,261.6],3.5),END,0.8)
m=np.stack([L,R],1); m=np.tanh(m*1.2)/1.2; m/=np.max(np.abs(m))*1.12
with wave.open('/dev/shm/work/music.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((m*32767).astype('<i2').tobytes())
print('music ok', tAre, tThink, tHere, tFu, tOut)
