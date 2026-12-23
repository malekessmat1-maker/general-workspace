"""The band of the show, every note computed here (no samples, no licences): oud, shamisen, nay, darbuka, riq, taiko, temple blocks, bowl.
The tune: a Japanese phrase (in-sen: D Eb G A C) and an Egyptian answer (Hijaz: D Eb F# G A). They share three notes, so they can sit at one table."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR=48000; R=np.random.default_rng(7)
N_={'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'F#':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11}
hz=lambda n:440*2**((N_[n[:-1]]+12*(int(n[-1])+1)-69)/12)
def band(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
def res(x,f,q,g): w=2*np.pi*f/SR; r=np.exp(-w/(2*q)); return g*lfilter([1-r],[1,-2*r*np.cos(w),r*r],x)
def ks(f,d,pos=.18,bright=.5,dec=.996,pick=.0016,seed=0):
    """a plucked string: a burst of noise going round a loop that loses its top a little every turn"""
    n=int(d*SR); L=SR/f-.5-(1-bright)*.0; I=int(L); fr=L-I; r=np.random.default_rng(seed+int(f*10)); ex=r.uniform(-1,1,I+2); ex=lfilter([1-.35],[1,-.35],ex); ex-=ex.mean(); x=np.zeros(n); x[:I]=ex[:I]; p=max(1,int(I*pos)); x[p:]-=.85*x[:-p].copy()
    # y[k]=x[k]+dec*((1-b)*y[k-I']+b*y[k-I'-1]) with a fractional delay
    b=.5*(1-bright)+.02; h=np.convolve([1-fr,fr],[1-b,b])*dec; a=np.zeros(I+len(h)); a[0]=1; a[I:I+len(h)]-=h; return lfilter([1],a,x)
def env(n,a=.002,r=.08): e=np.ones(n); i=int(a*SR); e[:i]=np.linspace(0,1,i); j=min(n,int(r*SR)); e[-j:]*=np.linspace(1,0,j); return e
def oud(note,d=1.4,v=1.,bend=0.):
    f=hz(note); n=int(d*SR); y=ks(f,d,.14,.62,.9965,seed=1)+.8*ks(f*1.0028,d,.16,.60,.9962,seed=2); y=y+res(y,118,6,2.2)+res(y,232,7,1.5)+res(y,410,8,.7); k=int(.006*SR); y[:k]+=band(R.normal(0,1,k),1800,6000)*.5*np.linspace(1,0,k); y=band(y,70,5200); return v*y/np.abs(y).max()*env(n,.001,min(.3,d*.4))
def sham(note,d=.9,v=1.):
    f=hz(note); n=int(d*SR); y=ks(f,d,.08,.80,.9925,seed=5); t=np.arange(n)/SR; y=y+res(y,520,5,1.2)+res(y,900,6,1.)+.30*np.sin(2*np.pi*310*t)*np.exp(-t*60); k=int(.012*SR); y[:k]+=band(R.normal(0,1,k),900,7000)*1.2*np.exp(-np.arange(k)/k*4); y=np.tanh(1.6*y/np.abs(y).max()); y=band(y,180,8500); return v*y/np.abs(y).max()*env(n,.0008,.2)
def nay(note,d,v=1.,frm=None,vib=1.):
    n=int(d*SR); t=np.arange(n)/SR; f=np.full(n,hz(note)); 
    if frm: k=int(.13*SR); f[:k]=np.geomspace(hz(frm),hz(note),k)
    f=f*(1+.0065*vib*np.sin(2*np.pi*5.1*t+R.uniform(0,6))*np.clip((t-.25)/.4,0,1)); p=2*np.pi*np.cumsum(f)/SR; a=np.clip(t/.09,0,1)**.7*np.clip((d-t)/.16,0,1); br=band(R.normal(0,1,n),900,5200); y=np.sin(p)+.34*np.sin(2*p+.4)+.20*np.sin(3*p)+.05*np.sin(4*p); y=y*(1+.10*np.sin(2*np.pi*5.1*t)); return v*.55*(y*.6+br*.16*(1+.6*np.sin(p)))*a
def dum(v=1.): t=np.arange(int(.55*SR))/SR; f=78+46*np.exp(-t*38); y=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*8.5)+.28*np.sin(2*np.pi*196*t)*np.exp(-t*22); y[:300]+=band(R.normal(0,1,300),200,2500)*.4; return v*y
def tak(v=1.): t=np.arange(int(.16*SR))/SR; y=.7*np.sin(2*np.pi*612*t)*np.exp(-t*52)+.5*np.sin(2*np.pi*1010*t)*np.exp(-t*70)+band(R.normal(0,1,len(t)),2200,9000)*.55*np.exp(-t*85); return v*y*.8
def ka(v=1.): return band(tak(v*.7),900,None)
def riq(v=1.): t=np.arange(int(.14*SR))/SR; y=sum(np.sin(2*np.pi*f*t+i) for i,f in enumerate((6320,7480,8210,9650,11200)))*.12+band(R.normal(0,1,len(t)),6500)*.35; return v*y*np.exp(-t*36)*(1+.7*np.sin(2*np.pi*31*t))
def taiko(v=1.,f0=52): t=np.arange(int(1.5*SR))/SR; f=f0+34*np.exp(-t*26); y=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3.4)+.35*np.sin(2*np.pi*f0*1.59*t)*np.exp(-t*7)+.2*np.sin(2*np.pi*f0*2.14*t)*np.exp(-t*10); k=900; y[:k]+=band(R.normal(0,1,k),150,1800)*.8*np.exp(-np.arange(k)/200); return v*np.tanh(y*1.3)
def block(v=1.,f=880.): t=np.arange(int(.22*SR))/SR; return v*(np.sin(2*np.pi*f*t)*np.exp(-t*42)+.45*np.sin(2*np.pi*f*2.71*t)*np.exp(-t*75)+.2*np.sin(2*np.pi*f*.5*t)*np.exp(-t*30))
def bowl(v=1.,f=392.,d=4.): t=np.arange(int(d*SR))/SR; y=sum(a*np.sin(2*np.pi*f*r*t*(1+.0004*i))*np.exp(-t*k) for i,(r,a,k) in enumerate(((1,1,.9),(1.006,.6,.9),(2.71,.55,1.7),(5.15,.28,3.2),(8.2,.12,6)))); return v*y*env(len(t),.004,.5)
def hall(x,t=1.1,wet=.2,seed=1):
    n=int(t*SR); r=np.random.default_rng(seed); ir=r.normal(0,1,(n,2))*np.exp(-np.arange(n)/SR*6.9/t)[:,None]; ir=np.stack([band(ir[:,c],220,4800) for c in(0,1)],1); ir/=np.sqrt((ir**2).sum(0)); x=x if x.ndim==2 else np.stack([x,x],1); d=np.vstack([x,np.zeros((n,2))]); return d*(1-wet*.4)+np.stack([fftconvolve(d[:,c],ir[:,c])[:len(d)] for c in(0,1)],1)*wet
class Tune:
    """a page of notes in seconds -> stereo"""
    def __init__(s,d): s.b=np.zeros((int((d+3)*SR),2)); s.d=d
    def put(s,t,y,g=1.,pan=0.):
        i=int(t*SR); 
        if i<0 or i>=len(s.b): return
        k=min(len(y),len(s.b)-i); s.b[i:i+k]+=y[:k,None]*g*np.array([min(1,1-pan),min(1,1+pan)])
    def out(s,wet=.16,t=1.1,cut=None):
        x=hall(s.b,t,wet)
        if cut is not None: n=int(cut*SR); x=x[:n]; k=int(.02*SR); x[-k:]*=np.linspace(1,0,k)[:,None]        # stops dead, like a hand on the strings
        return x
MAQ=[(0,'D'),(1,'T'),(3,'T'),(4,'D'),(6,'T')]                                              # maqsoum, in eighths
def groove(T,t0,t1,e,lv=1.,fill=False,jing=False,brk=None):
    b=0; t=t0
    while t<t1-.01:
        for k,s in MAQ:
            q=t+k*e
            if q<t1-.01: T.put(q,dum(.95*lv) if s=='D' else tak(.62*lv),1.,-.08 if s=='D' else .10)
        for k in((2,5,7) if not fill else(2,2.5,5,5.5,7,7.5)):
            if t+k*e<t1-.01: T.put(t+k*e,ka(.34*lv),1.,.14)
        if jing: [T.put(t+k*e,riq(.42*lv*(1 if k%2 else .6)),1.,-.35) for k in range(8) if t+k*e<t1-.01]
        t+=8*e; b+=1
RIFF=[(0,'D3',1),(1,'D3',.6),(1.5,'Eb3',.7),(2,'F#3',.9),(3,'G3',.9),(4,'F#3',1),(5,'Eb3',.7),(5.5,'F#3',.6),(6,'Eb3',.8),(7,'D3',.9)]
RIFF2=[(0,'A3',1),(1,'G3',.7),(1.5,'A3',.6),(2,'Bb3',.9),(3,'A3',.8),(4,'G3',1),(5,'F#3',.7),(5.5,'G3',.6),(6,'Eb3',.8),(7,'D3',1)]
def riff(T,t0,t1,e,R_=(RIFF,RIFF2),v=.8,ins=oud,up=0,pan=-.12):
    t=t0; k=0
    while t<t1-.01:
        for q,n,g in R_[k%len(R_)]:
            if t+q*e<t1-.01: T.put(t+q*e,ins(n[:-1]+str(int(n[-1])+up),max(.35,e*2.2)),g*v,pan)
        t+=8*e; k+=1
def title():
    T=Tune(2.9); T.put(.30,taiko(1.),.95); [T.put(t,sham(n,d),v,.12) for t,n,d,v in((.30,'D5',.5,.8),(.52,'Eb5',.3,.6),(.66,'A4',.7,.8))]; T.put(1.05,taiko(.8,60),.7)
    [T.put(1.05+i*.13,oud(n,.5 if i<6 else 1.6),v,-.12) for i,(n,v) in enumerate((('D3',.9),('Eb3',.7),('F#3',.85),('G3',.8),('F#3',.7),('Eb3',.75),('D3',1.)))]; [T.put(t,dum(.8),1.) for t in(1.05,1.83)]; [T.put(t,tak(.6),1.,.1) for t in(1.31,1.44,1.70)]; T.put(1.96,tak(.8),1.,.1); return T.out(.2,1.3)
def clock(d):
    T=Tune(d); e=.25; groove(T,0,d-.35,e,.85,jing=True); riff(T,0,d-.35,e,v=.75); [T.put(i*.5,block(.45,(880,740)[i%2]),1.,.3) for i in range(int((d-.35)/.5)+1)]; [T.put(t,sham(n,.5),.5,.25) for i in range(int(d/4)+1) for t,n in((i*4+1.75,'D5'),(i*4+1.875,'Eb5'),(i*4+3.75,'A4'),(i*4+3.875,'C5')) if t<d-.4]; return T.out(.12,.7,cut=d-.05)
def walk(d,mid,hot):
    """0-mid: steps; mid-hot: the oud joins; hot-d: everybody"""
    T=Tune(d); e=.25; groove(T,0,mid,e,.55); groove(T,mid,hot,e,.75,jing=True); riff(T,mid,hot,e,v=.65); groove(T,hot,d,e/2*1.0,1.,fill=True,jing=True); riff(T,hot,d,e/2,v=.85); riff(T,hot,d,e/2,v=.45,ins=sham,up=1,pan=.25); [T.put(t,taiko(.7),1.) for t in np.arange(hot,d,.5)]; return T.out(.10,.6,cut=d)
def warm(d,k=0):
    """slow, alone, no drum"""
    T=Tune(d); P=[(0,'D3',1.),(.55,'A3',.7),(1.1,'Bb3',.75),(1.55,'A3',.6),(2.1,'G3',.7),(2.65,'F#3',.8),(3.5,'D3',.8),(4.05,'A3',.55),(4.6,'G3',.6),(5.15,'Eb3',.7),(5.9,'D3',.85),(7.2,'D3',.6),(7.75,'A3',.55),(8.3,'D4',.6)]; [T.put(t,oud(n,2.2),v*.62,-.15) for t,n,v in P if t<d]
    for t,n,l,f in((1.1,'D5',1.5,'C5'),(2.65,'A4',1.3,'Bb4'),(4.05,'Bb4',.55,None),(4.6,'A4',.55,None),(5.15,'G4',.7,None),(5.9,'F#4',1.6,'G4'),(7.7,'A4',1.8,'G4')):
        if t<d-.5: T.put(t,nay(n,min(l,d-t),.42,f),1.,.18)
    return T.out(.34,1.9)
def end(d):
    """the scroll: Japan asks, Cairo answers, one drum signs"""
    T=Tune(d); [T.put(t,sham(n,.8),v*.6,.15) for t,n,v in((.4,'D5',1),(.65,'Eb5',.7),(.9,'A4',.9),(1.4,'G4',.7),(1.65,'A4',.8))]; [T.put(1.2+i*.25,oud(n,1.0),v*.8,-.12) for i,(n,v) in enumerate((('D3',.9),('Eb3',.7),('F#3',.9),('G3',.8),('A3',.9),('G3',.7),('F#3',.8),('Eb3',.8)))]; groove(T,1.2,3.4,.25,.55); T.put(3.2,oud('D3',2.6),.95,-.12); T.put(3.2,oud('A3',2.6),.5,-.05); T.put(3.2,oud('D4',2.4),.5,.05); T.put(3.2,nay('D5',2.0,.30,'Eb5'),1.,.2); T.put(3.8,taiko(1.),.9); return T.out(.24,1.6)
if __name__=='__main__':
    import scipy.io.wavfile as wf,sys
    for n,y in(('title',title()),('clock',clock(5.9)),('walk',walk(14.,5.,10.3)),('warm',warm(9.)),('end',end(6.))): wf.write(f'{sys.argv[1]}/{n}.wav',SR,(y/np.abs(y).max()*30000).astype(np.int16)); print(n,round(len(y)/SR,2),round(float(np.abs(y).max()),2))
