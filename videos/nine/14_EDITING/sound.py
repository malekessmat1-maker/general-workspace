"""TAKAI 2 '[Sound]': what an owner hears at night. One line of light is the car, and his nerves."""
from eng import *
DUR=38.0; E0=33.2
CAR=cv2.imread('/home/user/nine/cars/cupra.png',-1).astype(np.float32)/255          # a real photographed car (SupaKoto job, wrapped in TAKAI film)
def outline():
    """the real car's own edge: from the tail, over the roof, to the nose"""
    m=(cv2.GaussianBlur(CAR[...,3],(0,0),2)>.5).astype(np.uint8); c=max(cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0,:].astype(float)
    g0=int(np.argmin(np.abs(c[:,1]-745)+c[:,0]*2)); g1=int(np.argmin(np.abs(c[:,1]-800)-c[:,0]*2)); p,q=(c[g0:g1+1],np.vstack([c[g1:],c[:g0+1]])[::-1]) if g0<g1 else (np.vstack([c[g0:],c[:g1+1]]),c[g1:g0+1][::-1])
    p=p if p[:,1].mean()<q[:,1].mean() else q; k=np.hanning(43); k/=k.sum(); return np.stack([np.convolve(np.pad(p[:,i],21,'edge'),k,'valid') for i in(0,1)],1)
S=W*.86/1480 if V else .74; CX,GY=W/2-6,H*.535 if V else H*.60
o=outline(); o=np.stack([(o[:,0]-800)*S+CX,(o[:,1]-868)*S+GY],1)
_M=np.float32([[S,0,CX-800*S],[0,S,GY-868*S]]); CA=cv2.warpAffine(CAR[...,3],_M,(W,H),flags=cv2.INTER_AREA)[...,None]; CP=np.where(CA>.01,cv2.warpAffine(CAR[...,:3][...,::-1]*CAR[...,3:],_M,(W,H),flags=cv2.INTER_AREA)/np.maximum(CA,.01),0)
XX=np.arange(W,dtype=np.float32)[None,:,None]; YY=np.arange(H,dtype=np.float32)[:,None,None]; LUM=CP.mean(2,keepdims=True); NIGHT=(CP*.35+LUM*.65)**1.35*np.array([.80,.90,1.12],np.float32); TRUE=CP**1.08*np.array([1.03,1.0,.97],np.float32)
def seg(a,b): n=max(2,int(np.hypot(*(b-a))/2)); return a+(b-a)*np.linspace(0,1,n,endpoint=False)[:,None]
f0,f1=o[0],o[-1]; P=np.vstack([seg(np.array([-20.,GY]),np.array([f0[0]-16,GY])),seg(np.array([f0[0]-16,GY]),f0),o,seg(f1,np.array([f1[0]+16,GY])),seg(np.array([f1[0]+16,GY]),np.array([W+20.,GY]))])
d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; N=int(d[-1]/2.); s=np.linspace(0,d[-1],N); P=np.stack([np.interp(s,d,P[:,i]) for i in(0,1)],1); k=np.ones(15)/15; T=np.gradient(P,axis=0); T/=np.hypot(*T.T)[:,None]; NM=np.stack([T[:,1],-T[:,0]],1); NM=np.stack([np.convolve(np.pad(NM[:,i],7,'edge'),k,'valid') for i in(0,1)],1)
on=(P[:,0]>f0[0]-4)&(P[:,0]<f1[0]+4)&(P[:,1]<GY-8); i0,i1=np.where(on)[0][[0,-1]]
def at(u): return lerp(s[i0],s[i1],u)
# (time, how long, where on the car 0 nose..1 tail (start,end), size, wave length, speed, arabic, english)
EV=[(3.0,3.2,(-.15,1.15),34,60,34,'موتوسيكل معدّي… لازق فيها','a motorbike squeezing past her'),
    (6.9,2.2,(.30,.30),44,46,40,'كورة. عيال الجيران','a football. the neighbours’ kids'),
    (9.8,3.0,(.95,.10),26,22,62,'مفاتيح في إيد حد ماشي جنبها','keys, in the hand of someone walking past her'),
    (13.4,2.4,(.62,.62),40,90,26,'باب عربية بيتفتح. اللي راكنة جنبك','a car door opening. the one parked next to yours'),
    (16.4,2.2,(.50,.50),52,52,38,'قطة نطّت. على إيه؟','a cat jumped. onto what?')]
R0=24.2; RE=[(24.4,1.7,0),(26.0,1.2,1),(27.2,1.6,2),(28.7,1.1,3)]
def disp(t):
    D=np.zeros(N); br=math.sin(2*math.pi*t/3.6); D+=np.where(on,1,0)*2.2*br*(.4 if t<20 else 1)
    def add(a,L,pos,A,wl,sp,g=1.):
        u=(t-a)/L
        if 0<=u<=1.25: c=lerp(at(pos[0]),at(pos[1]),min(1,u)); env=sm(u/.05)*np.exp(-max(0,(u-(.75 if pos[0]!=pos[1] else 0)))*4.2); w=46+240*(min(u,1) if pos[0]==pos[1] else .35); return A*g*env*np.exp(-((s-c)/w)**2)*np.sin((s-c)/wl*6.28-(t-a)*sp)*(.7+.3*np.sin((t-a)*91))
        return 0
    for a,L,p,A,wl,sp,*_ in EV: D+=add(a,L,p,A,wl,sp)
    if 19.0<t<21.2: D+=3*np.sin(t*70)*sm((t-19)/.2)*sm((21.2-t)/.3)*np.sin(s/19)
    F=np.zeros(N)
    for a,L,i in RE: _,_,p,A,wl,sp,*_=EV[i]; F+=add(a,L*1.3,p,A*.42,wl,sp)
    return D,F
def poly(b,Q,w): cv2.polylines(b,[np.round(Q*16).astype(np.int32)],False,1.,w,cv2.LINE_AA,4)
def glow(x,Q,col,al,w=4):
    if al<=.01: return x
    y0,y1=max(0,int(Q[:,1].min())-90),min(H,int(Q[:,1].max())+90); b=np.zeros((y1-y0,W),np.float32); poly(b,Q-np.array([0,y0]),w); g=cv2.GaussianBlur(b,(0,0),5)*1.1+cv2.resize(cv2.GaussianBlur(cv2.resize(b,(W//4,(y1-y0)//4),interpolation=cv2.INTER_AREA),(0,0),7),(W,y1-y0))*1.6
    x[y0:y1]+=(b*.95+g*.55)[...,None]*col*al; return x
COLD=np.array([.78,.86,1.],np.float32); HOT=np.array([1.,.46,.28],np.float32); FILM=22.2
def br(x,ar,en,k,big=70,cy=.63):
    if k<=0 or os.environ.get('CLEAN'): return x
    z=fit('['+ar+']',ARB,big,W*.86); a=txt(ar,ARB,z); w=a.shape[1]-60; y=H*cy if V else H*.72
    for q,sx in(('[',-1),(']',1)): x=put(x,txt(q,IL,int(z*1.1)),COLD*.6,W/2+sx*(w/2+z*.42),y+4,k,0)
    x=put(x,a,INK,W/2,y,k,0); return put(x,txt('['+en+']',IM,30),INK*.62,W/2,y+z*1.02,k*.95,0)
def draw(t):
    if t>=E0: return takai_end(t-E0,'نام. هي لابسة تاكاي','Sleep. She’s wearing TAKAI.')
    x=np.zeros((H,W,3),np.float32)+np.array([.010,.013,.022],np.float32); D,F=disp(t); A=min(1,np.abs(D).max()/30); on_=.46+.54*sm((t-.15)/1.5)
    fx=lerp(P[i0,0]-60,P[i1,0]+260,eo((t-FILM)/1.7)) if t>FILM else -999                      # behind the gold line the paint comes up, safe
    e=.17*sm((t-1.6)/1.6)*(1+.15*math.sin(t*1.7)); w=np.zeros((1,W,1),np.float32)+e
    for a,L,p,*_ in EV+[(a,L,EV[i][2]) for a,L,i in RE]:
        u=(t-a)/L
        if 0<u<1.2: c0=np.interp(at(lerp(p[0],p[1],min(1,u))),s,P[:,0]); w=w+(.62 if t<FILM else .16)*np.exp(-((XX-c0)/210)**2)*math.sin(math.pi*min(1,u/1.2))
    q=np.clip((fx-XX)/260,0,1)*(1-.45*sm((t-29.6)/3)); car=NIGHT*w*(1-q)+TRUE*(.80*q)
    x=x*(1-CA)+car*CA; R0_=int(GY+34*S); rn=int(150*S); x[R0_:R0_+rn]+=(cv2.GaussianBlur((car*CA)[R0_-rn:R0_][::-1],(0,0),7))*np.linspace(.22,0,rn)[:,None,None]
    n=int(N*on_); Q=P+NM*D[:,None]; al=.75+.35*A
    calm=sm((t-FILM)/1.); c=COLD*(1-A)+HOT*A
    if n>4: x=glow(x,Q[:n],c,al)
    if n>4:                                   # reflection on the wet ground
        R=Q[:n].copy(); R[:,1]=2*GY+14-R[:,1]*1.; R[:,1]=GY+14+(R[:,1]-GY-14)*.55; x=glow(x,R,c,al*.10,2)
    if t>FILM:                                # the film: a second line, just outside the first
        u=eo((t-FILM)/1.7); m=slice(i0,int(lerp(i0+4,i1,u))); G=P[m]+NM[m]*(15+F[m])[:,None]; x=glow(x,G,GOLD,.95,3); h=G[-1]
        if u<1: q=cv2.GaussianBlur(cv2.circle(np.zeros((H,W),np.float32),(int(h[0]),int(h[1])),7,1,-1),(0,0),9)[...,None]*GOLD*6; x+=q
    if t<1.45: x=br(x,'٣ الفجر. إنت صاحي ليه؟','3 am. why are you awake?',win(t,-1,1.42,.1,.16))
    if t<2.95: x=br(x,'هدوء','silence',win(t,1.5,2.92,.2,.2))
    for a,L,_,_,_,_,ar,en in EV: x=br(x,ar,en,win(t,a,a+L+.45,.10,.25))
    x=br(x,'إنت، قايم تبص من البلكونة. تالت مرة','you, getting up to check from the balcony. third time',win(t,19.0,21.9,.12,.4))
    x=br(x,'نفس الموتوسيكل','the same motorbike',win(t,24.4,25.8,.08,.12)); x=br(x,'نفس العيال','the same kids',win(t,26.0,27.05,.08,.12)); x=br(x,'نفس المفاتيح','the same keys',win(t,27.2,28.55,.08,.12)); x=br(x,'نفس الباب','the same door',win(t,28.7,29.8,.08,.15))
    x=br(x,'شخير','snoring',win(t,30.4,33.1,.2,.2),96); return x
def sound(m):
    m.add(0,'1787',.10,dur=22,a=2,b=1,hi=6000); m.add(22,'1787',.06,dur=12,a=.6,b=1.5,hi=3500); m.add(0,'2678',.05,dur=33,a=2,b=2,hi=900)
    def moto(t,g,lo,hi): m.add(t,'2732',g,off=1.6,dur=3.4,a=.5,b=1.,hi=hi)
    moto(2.7,.75,0,9000)
    for i,q in enumerate((0,.42,.75,1.0,1.18)): m.add(6.95+q,'2077',.8*.72**i,dur=.35,wet=.35,vt=1.3,pan=-.3)
    m.add(7.5,'2263',.25,wet=.5,hi=3500); m.add(6.95,sub(120,50,.4),.5)
    m.add(9.8,'1558',.55,dur=2.6,pan=.3)
    m.add(13.4,'3129',.55,wet=.25); m.add(13.42,'199',.12,dur=1.2); m.add(13.4,sub(100,42,.6),.6)
    m.add(16.35,sub(110,52,.35),.65); m.add(16.4,'86',.45,wet=.3)
    m.add(19.05,'337',.35,dur=1.2); m.add(19.6,'199',.22,off=2.2,dur=1.8,hi=5000)
    for t in np.arange(3.2,21.6,.86): m.add(t,'490',.10+.022*(t-3),dur=.7,hi=260)
    m.add(FILM,'2607',.22,rate=.8,dur=1.4); m.add(FILM+.1,'871',.05,lo=1500,dur=1.8)
    moto(24.2,.20,0,700); m.add(26.05,'2077',.20,hi=600); m.add(26.4,'2077',.12,hi=600); m.add(27.2,'1558',.13,hi=1100,dur=1.4); m.add(28.75,'3129',.17,hi=520)
    m.add(29.9,'2236',.65,off=0,dur=3.4,a=.2,b=.4); m.add(E0,sub(66,42,1.6),.3)
    m.music('w594954',0,.30,((0,0),(22.,0),(23.4,.55),(30,.4),(33,.9),(37,.8)))
if __name__=='__main__': mk('sound',draw,DUR,sound,-16,dict(vig=.1,hal=.0,grain=.010))
