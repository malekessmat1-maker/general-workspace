"""the sound of episode one: five people, a street, and a band of my own. film(P) -> Mix with .v (voices), .b (voices+effects), .m (music)"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/supakoto/src')
import numpy as np, librosa
from sfx import *; import band as B, eng
st=lambda y:np.stack([y,y],1) if y.ndim==1 else y
T_=lambda d:np.arange(int(d*SR))/SR
def tone(f0,f1,d,k=6.,g=1.): t=T_(d); f=f0*(f1/f0)**(t/d); return st(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*k)*g)
def servo(): t=T_(.42); f=250+190*np.sin(np.pi*t/.42)**.6; y=np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*.4+np.sin(2*np.pi*np.cumsum(f*3.02)/SR)*.4; y=B.band(y,300,3800)*np.clip(t/.03,0,1)*np.clip((.42-t)/.05,0,1); y[-900:]+=B.band(B.R.normal(0,1,900),800,5000)*np.exp(-np.arange(900)/160)*1.3; return st(y)
def chirp(d=.32): t=T_(d); f=1450-260*t/d; y=np.sin(2*np.pi*np.cumsum(f*(1+.012*np.sin(2*np.pi*63*t)))/SR)*(.6+.4*np.sin(2*np.pi*31*t)); return st(B.band(y+B.band(B.R.normal(0,1,len(t)),900,3200)*.8,700,4200)*np.clip(t/.03,0,1)*np.clip((d-t)/.12,0,1))
def pat(): t=T_(.22); return st(B.band(B.R.normal(0,1,len(t)),500,3800)*np.exp(-t*60)*.9+np.sin(2*np.pi*150*t)*np.exp(-t*34)*.8)         # a palm on straw
def steps(): t=T_(.14); return st(B.band(B.R.normal(0,1,len(t)),240,1700)*np.exp(-t*48)+np.sin(2*np.pi*92*t)*np.exp(-t*40)*.7)
def paw(): t=T_(.05); return st(B.band(B.R.normal(0,1,len(t)),900,4200)*np.exp(-t*120))
def pop_(f=420): t=T_(.11); g=f*(1+1.6*(t/.11)**.7); return st(np.sin(2*np.pi*np.cumsum(g)/SR)*np.exp(-t*24))
def gust(d): t=T_(d); y=B.band(B.R.normal(0,1,len(t)),260,900,1)*(.5+.5*np.sin(2*np.pi*t/d*1.3-1.2))**2; return st(y)
def brush(d=.6): t=T_(d); y=B.band(B.R.normal(0,1,len(t)),1800,7500)*np.sin(np.pi*np.clip(t/d,0,1))**.8*(.6+.4*np.sin(2*np.pi*7*t)); return st(y)
def riser(d): t=T_(d); y=B.band(B.R.normal(0,1,len(t)),500,5000)*(t/d)**2.5; return st(y)
def stop(): return st(B.taiko(1.,48))
# name -> (sound, loudness of its peak, where it sits left/right)
def fx(m,t,n,g,du=None):
    A=lambda x,k=1.,**q:m.add(t,x,g*k,**q)
    if n=='paw': A(paw(),.10,pan=-.3)
    elif n=='whoosh': m.add(t-.25,'1492',g*.35,off=.95 if False else 0,a=.05) if t>.9 else m.add(max(0,t),'1492',g*.30,off=.75)
    elif n=='swish': m.add(max(0,t-.28),'1490',g*.34,off=.35)
    elif n=='whip': m.add(t-.05,'1490',g*.30,off=.45,rate=1.35)
    elif n=='taiko': pass                                                    # the band plays it
    elif n=='taiko2': m.add(t,st(B.taiko(1.,58)),g*.30)
    elif n=='bell': m.add(t,B.hall(B.bowl(.9,392.,3.6),1.6,.25),g*.22)
    elif n=='tok': m.add(t,st(B.block(1.,880)),g*.24)
    elif n=='tok2': m.add(t,st(B.block(1.,620)),g*.26)
    elif n=='tik': m.add(t,st(B.block(1.,1900)),g*.20,hi=6000)
    elif n=='engine': A('1566',.36,off=.12,b=.4,pan=.05)
    elif n=='skid': A(chirp(.30),.13,lo=600)
    elif n=='carpass': m.add(t-.55,'1538',g*.55,a=.2,pan=-.35)
    elif n=='broom': m.add(t,'162',g*.16,off=8.6,dur=.75,rate=1.25,a=.05,b=.2,pan=.4)
    elif n=='shutter': A('191',.12,dur=1.2,rate=1.3,b=.3,pan=.3)
    elif n=='gasman': [m.add(t+i*.13,'2836',g*.14,rate=.62,dur=.35,pan=-.5) for i in range(4)]
    elif n=='fly': m.add(t,'2695',g*.30,dur=1.18,a=.3,b=.03,lo=250,pan=.35)
    elif n=='fly2': m.add(t,'2695',g*.30,off=2,dur=1.0,a=.02,b=.7,lo=250,pan=.55)
    elif n=='cloth': A('2389',.14,dur=.45,hi=5500)
    elif n=='ring': m.add(t,'1357',g*.30,dur=.72,b=.12,lo=700,hi=4200,pan=.2)
    elif n=='click': m.add(t,st(B.block(1.,1400)),g*.14)
    elif n=='meow': A('93',.26,pan=-.3)
    elif n=='fry': m.add(t,'121',g*.50,off=4,dur=du or 4,a=.12,b=.05,lo=300,pan=.35)
    elif n=='fryhit': m.add(t,'121',g*.60,off=1,dur=.8,a=.004,b=.6,pan=.35)
    elif n=='spoon': [m.add(t+i*.11,'2836',g*.17,dur=.10,rate=1.25+.1*(i%2),b=.04,lo=1200,pan=.25) for i in range(2)]
    elif n=='glass': A('2836',.24,dur=.4,rate=.8,pan=.2)
    elif n=='step': A(steps(),.17)
    elif n=='pop': A(pop_(),.17)
    elif n=='gust': m.add(max(0,t-.3),gust(5.),g*.14,a=1.,b=1.5)
    elif n=='pat': A(pat(),.30,pan=-.1)
    elif n=='carin': m.add(t,'1536',g*.50,off=8.02,dur=1.25,a=.15,b=.35,pan=.2); m.add(t+.88,st(B.dum(1.)),g*.18)
    elif n=='brake': A(chirp(.24),.15,rate=1.06)
    elif n=='creak': m.add(t,'177',g*.22,pan=.1); m.add(t+.35,'177',g*.14,rate=.9,pan=.1)
    elif n=='horn': m.add(t,'717',g*.34,hi=6000); m.add(t+.24,'717',g*.34,hi=6000)
    elif n=='knock': [m.add(t+i*.13,'1861',g*.22,off=.2,dur=.35) for i in range(2)]
    elif n=='zagh': m.add(t,'531',g*.22,off=.2,dur=1.7,a=.03,b=.9)
    elif n=='servo': A(servo(),.12,pan=.25)
    elif n=='glow': m.add(t,B.hall(sum(np.pad(B.bowl(.5,f,1.6),(4320*i,4320*(4-i))) for i,f in enumerate((587.,740.,880.,1175.))),1.4,.35),g*.17)
    elif n=='stop': m.add(t,stop(),g*.42,b=.4)
    elif n=='paper': A('2383',.30,b=.1)
    elif n=='brush': A(brush(.5),.10)
    elif n=='stamp': m.add(t,pat(),g*.22)
    elif n=='riser': m.add(t,riser(du or 1.6),g*.12,pan=0)
    else: print('no sound for',n)
def young(z,f=1.,n=4.2):
    """a grown voice made a child's: n semitones up, the mouth only f smaller, so the consonants stay sharp"""
    import subprocess; k=2**(f/12); r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',f'asetrate={int(SR*k)},aresample={SR},rubberband=pitch={2**((n-f)/12):.4f}:tempo={1/k:.4f}:formant=preserved:transients=crisp','-ac','1','-ar',str(SR),'-f','f32le','-'],input=z.astype(np.float32).tobytes(),capture_output=True,check=True); y=np.frombuffer(r.stdout,np.float32)
    e=lambda q:np.convolve(np.abs(q),np.ones(SR//100)/(SR//100),'same')[::SR//1000]; m=min(len(y),len(z)); a,b=e(y[:m]),e(z[:m]); c=np.correlate(a-a.mean(),b-b.mean(),'full'); l=int(np.argmax(c)-(len(b)-1))*(SR//1000); y=y[l:] if l>0 else np.r_[np.zeros(-l,np.float32),y]; young.lag=l
    return np.r_[y,np.zeros(max(0,len(z)-len(y)),np.float32)][:len(z)]
def voice(P,k,i,mode=None):
    r=P.ln(k,i); y=load(r['f'],max(0,r['a']-.02),r['b']-r['a']+.06)*eng.level(r['f']); z=y.mean(1)
    if mode=='phone': z=bp(st(z),420,3000,3)[:,0]; z=np.tanh(z*3.2)/2.6
    if mode=='phone2': z=bp(st(z),110,9000)[:,0]
    if mode=='kid': z=young(z)
    y=eng.even(fade(st(z),.012,.05)); return y*(.72 if mode=='phone' else 1.)
def crowd(P):
    """eight neighbours out of the takes there are: other pitches, other rooms"""
    O=[]; two=lambda k,i:(lambda r:load(r['f'],r['a']+next(w[1] for w in r['w'][::-1] if 'خمس' in w[0])-.03,1.25)*eng.level(r['f']))(P.ln(k,i))
    for k,i,s in(('m',0,0),('w',0,0),('m',1,-2.5),('w',0,2.5),('m',0,3),('w',0,-2),('m',1,1.5),('w',0,5)): z=two(k,i).mean(1).astype(np.float32); z=librosa.effects.pitch_shift(z,sr=SR,n_steps=s) if s else z; O.append(eng.even(fade(st(z),.01,.08)))
    return O
def level(P,m,under=3.,most=7.):
    """nobody's last word gets lost: a phrase said much more softly than the rest is brought up to `under` dB below the usual voice, never by more than `most`"""
    r=lambda x:(lambda n:20*np.log10(np.sqrt((x[:len(x)//n*n].reshape(len(x)//n,-1)**2).mean(1)).max()+1e-6))(SR//10); C=[(int(a*SR),int(min(b,P.CAPS[j+1][0]-.01 if j+1<len(P.CAPS) else P.DUR)*SR)) for j,(a,b,_) in enumerate(P.CAPS)]
    R=[r(m.v[i:j]) for i,j in C]; md=np.median(R); g=np.zeros(m.n)
    for (i,j),q in zip(C,R): g[i:j]=np.clip(md-under-q,0,most)
    k=np.hanning(int(.05*SR)); g=(10**(fftconvolve(g,k/k.sum(),'same')/20))[:,None]; m.b+=m.v*(g-1); m.v=m.v*g
def film(P):
    m=Mix(P.DUR); say=eng.say; tr=np.zeros((m.n,2)); at=lambda n:next(float(P.ST[i]) for i in range(len(P.SEL)) if P.name(i).startswith(n)); D=lambda n:next(P.SEL[i]['d'] for i in range(len(P.SEL)) if P.name(i).startswith(n)); cr=None
    def mus(t,y,g=.42):
        i=int(t*SR); k=min(len(y),m.n-i); m.m[i:i+k]+=y[:k]*g
    # the place: one long recording of a Cairo-like street under everything, opened and closed at the cuts
    LV=dict(street=.026,soft=.013,fast=.022,wind=.012,night=.0,cut=.026); bed=bp(load('2930',3,None),110,7000); bed=bed/np.sqrt((bed**2).mean()); cri=bp(load('39',1,None),300,9000); cri=cri/np.sqrt((cri**2).mean()); g=np.zeros(m.n); gn=np.zeros(m.n)
    for i,s in enumerate(P.SEL):
        a,b=int(P.ST[i]*SR),int(P.ST[i+1]*SR); am=s.get('amb')
        if am in LV: g[a:b]=LV[am]
        if am=='cut': g[a+int(s['z']*SR):b]=0
        if am=='night': gn[a:b]=.022; g[a:b]=.006
    k=np.hanning(int(.06*SR)); k/=k.sum(); g=fftconvolve(g,k,'same'); gn=fftconvolve(gn,k,'same'); lp=lambda x,n:np.vstack([x]*(n//len(x)+1))[:n]; m.b+=lp(bed,m.n)*g[:,None]+lp(cri,m.n)*gn[:,None]
    for i,s in enumerate(P.SEL):
        t0=float(P.ST[i])
        for q in s['say']:
            mode=q[3] if len(q)>3 else None; y=voice(P,q[1],q[2],mode); say(m,t0+q[0],y,1.); 
            if s.get('amb') in('street','soft','cut') and mode is None: r=verb(y,.35,.5,3,4200)[:len(y)+int(.3*SR)]-np.pad(y,((0,int(.3*SR)),(0,0)))*.75; m.add(t0+q[0],r,.10,peak=False)          # a wall behind them
        for e in s['sfx']:
            n=e[1]
            if n.startswith('crowd'):
                cr=cr or crowd(P)
                if n=='crowdall':
                    for j,y in enumerate(cr*2): m.add(t0+e[0]+j*.085,y,.30,pan=(-.6,.6,-.3,.3,-.8,.8,0,.2)[j%8],peak=False,wet=.25,vt=.9)
                else: say(m,t0+e[0],cr[int(n[5:])],.95)
            else: fx(m,t0+e[0],n,e[2],e[3] if len(e)>3 else None)
    level(P,m)
    mus(at('s03'),B.title(),.40); mus(at('s06'),B.clock(D('s06')),.30)
    w0=at('s16')+next(e[0] for e in P.SEL[P.idx('s16')]['sfx'] if e[1]=='step')-.1; w1=at('s17'); w2=at('s18'); w3=at('s19'); mus(w0,B.walk(w3-w0,w1-w0,w2-w0),.20)
    a=at('s21')+P.SEL[P.idx('s21')]['sfx'][0][0]; y=B.warm(at('s22')-a-.05)[:int((at('s22')-a-.02)*SR)]; mus(a+.05,y*np.interp(np.arange(len(y))/SR,[0,.62,1.1],[.22,.30,1.])[:,None],.46)     # the music waits for the word
    a=at('s26')+next(e[0] for e in P.SEL[P.idx('s26')]['sfx'] if e[1]=='glow'); mus(a,B.warm(at('s28')-a-1.2),.30); mus(at('s30')+.2,B.end(6.),.40)
    e=at('s31')+D('s31')-1.25; mus(e,B.hall(B.oud('D3',1.2),1.2,.3),.34)
    k=int(.012*SR)                                                             # music never leaks into the next joke
    for n in('s04','s07','s19','s22','s28'): i=int(at(n)*SR); m.m[i:i+int(.9*SR)]*=np.r_[np.linspace(1,0,k),np.zeros(int(.9*SR)-k)][:,None] if n!='s04' else np.linspace(1,0,int(.9*SR))[:,None]
    return m
