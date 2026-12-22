"""Sound design: place effects on a 48 kHz stereo timeline, duck the music, master to -15 LUFS."""
import subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; SFX='/home/user/supakoto/sfx/'; MUS='/home/user/supakoto/mus/'
def load(f, off=0, dur=None):
    f=str(f); f=f if '/' in f else SFX+f+'.mp3'
    c=['ffmpeg','-v','error','-ss',str(off)]+(['-t',str(dur)] if dur else [])+['-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-']
    return np.frombuffer(subprocess.run(c,capture_output=True).stdout,np.float32).reshape(-1,2).copy()
def bp(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x,axis=0)
    if hi: x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x,axis=0)
    return x
def fade(x,a=.005,b=.03):
    n=len(x); a=min(int(a*SR),n//2); b=min(int(b*SR),n//2); x=x.copy()
    if a: x[:a]*=np.linspace(0,1,a)[:,None]
    if b: x[-b:]*=np.linspace(1,0,b)[:,None]
    return x
def verb(x,t=1.6,wet=.3,seed=1,hi=5000):
    r=np.random.default_rng(seed); n=int(t*SR); ir=r.normal(0,1,(n,2))*np.exp(-np.arange(n)/SR*6.9/t)[:,None]; ir=bp(ir,150,hi); ir/=np.sqrt((ir**2).sum(0))
    d=np.vstack([x,np.zeros((n,2),x.dtype)]); w=np.stack([fftconvolve(x[:,c],ir[:,c])[:len(d)] for c in(0,1)],1)
    return d*(1-wet*.5)+np.vstack([w,np.zeros((len(d)-len(w),2))])*wet
def norm(x,p=1.0): return x*(p/max(1e-6,np.abs(x).max()))
class Mix:
    def __init__(s,end): s.n=int(end*SR); s.end=end; s.b=np.zeros((s.n,2)); s.m=np.zeros((s.n,2)); s.duck=np.ones(s.n)
    def add(s,t,x,g=1.0,pan=0.0,rate=1.0,off=0,dur=None,lo=None,hi=None,a=.004,b=.05,wet=0,vt=1.4,peak=True):
        if not isinstance(x,np.ndarray): x=load(x,off,dur)
        if rate!=1: i=np.arange(0,len(x)-1,rate); x=np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
        if lo or hi: x=bp(x,lo,hi)
        if peak: x=norm(x)
        x=fade(x,a,b)
        if wet: x=verb(x,vt,wet)
        x=x*g*np.array([min(1,1-pan),min(1,1+pan)]); i=int(t*SR); j=max(0,-i); i=max(0,i); k=min(len(x)-j,s.n-i)
        if k>0: s.b[i:i+k]+=x[j:j+k]
    def music(s,f,off=0,g=.5,env=((0,1),),t0=0):
        x=load(MUS+f+'.mp3',off,s.end-t0+.2); x=x/np.sqrt((x**2).mean())*.13; i=int(t0*SR); k=min(len(x),s.n-i)
        t=np.arange(k)/SR+t0; e=np.interp(t,[a for a,_ in env],[b for _,b in env]); s.m[i:i+k]+=x[:k]*g/.5*e[:,None]
    def dip(s,t0,t1,to=.3,r=.12):
        t=np.arange(s.n)/SR; s.duck=np.minimum(s.duck,1-(1-to)*np.clip((t-t0)/r+1,0,1)*np.clip((t1-t)/r+1,0,1))
    def save(s,out,lufs=-15):
        x=s.b+s.m*s.duck[:,None]; x=np.tanh(x*.9)/.9; k=int(.9*SR); x[-k:]*=np.linspace(1,0,k)[:,None]**1.3
        p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-af',f'loudnorm=I={lufs}:TP=-1.2:LRA=14','-ar',str(SR),out],stdin=subprocess.PIPE)
        p.communicate(x.astype(np.float32).tobytes())
def sub(f0,f1,d,g=1.0):
    t=np.arange(int(d*SR))/SR; f=f0*(f1/f0)**(t/d); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3.2/d); return np.stack([x,x],1)*g
def noise(d,lo,hi,seed=0): return norm(bp(np.random.default_rng(seed).normal(0,1,(int(d*SR),2)),lo,hi))
