"""سامي راي · الحلقة ١ · خمس دقايق.   VOICE=A|B|C  [CLEAN=1]
  pilot.py dur | list | still 1.2,5 | shot NAME u,u | pic A B out.mp4 | sound out.wav | stems DIR | srt out.srt
The voice sets the clock: every shot is as long as its lines need, and the silences are written in seconds."""
import os,sys,json,math,functools; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..','07_ANIMATION_RIGS')]; os.environ['ASP']='h'
import numpy as np, cv2
from comp import *; from sami import *; import ink as INKM, sami as SM, trace, cast as C, eng
from sheets import SEIZA
VOICE=os.environ.get('VOICE','A'); CLEAN=bool(os.environ.get('CLEAN')); LN=json.load(open('/home/user/nine/vo/pilot/lines.json')); RAWP='/home/user/nine/raw/pilot/'; W,H=1920,1080
INKOVER=INKM.over
TK={'s':'sami_'+VOICE,'c':'count_'+VOICE,'h':'hamada','r':'ragab','m':'man','w':'woman'}
ln=lambda k,i:LN[TK[k]][i]
L=lambda k,i:ln(k,i)['b']-ln(k,i)['a']
# ---------------------------------------------------------------- cameras of the rendered plates: where a point of the street falls on the frame
CAM=dict(lock=((-.1,-13.4,3.05),(-.1,0,1.36),45.5),near=((-.2,-5.2,1.1),(-.2,-.95,.93),60),close=((-.2,-5.2,1.12),(-.2,-.95,1.02),120),door=((-1.45,-9.4,1.75),(-1.45,-.95,1.66),55),two=((.42,-5.9,1.02),(.42,-.95,.86),50),two2=((.12,-5.2,1.02),(.12,-.95,.88),60),spot2=((.35,-8.4,6.4),(.25,-2.8,.1),44),nose=((-7.4,-7.3,1.25),(-2.35,-3.05,.98),50),eve=((-.2,-6.6,1.1),(-.2,-.95,1.0),52),bonnet=((-2.0,-5.7,1.95),(-1.12,-3.2,.80),62))
def pj(cam,p):
    """-> x, y, pixels per drawing unit (1000 units = 1.75 m), pitch of the view there"""
    e,t,l=(np.array(v,float) for v in CAM[cam][:2]).__iter__().__next__(),np.array(CAM[cam][1],float),CAM[cam][2]; f=t-e; f/=np.linalg.norm(f); r=np.cross(f,(0,0,1)); r/=np.linalg.norm(r); u=np.cross(r,f); d=np.array(p,float)-e; z=d@f; k=l/36*1920; return W/2+d@r/z*k,H/2-d@u/z*k,k/z*.00175,math.degrees(math.atan2(e[2]-p[2],np.hypot(*(e-np.array(p,float))[:2])))
PV=.14                                                            # height of the pavement
_pl={}; _h={}
FULL={('two',):(1520,1900,690,880,75),('wait','test_wait_0000'):(1255,1390,708,780,27)}
NM=dict(near='seta_0000',close='seta_0001',door='seta_0002',two='seta_0003',two2='seta_0004',spot2='seta_0005',eve='seta_0006',park='seta_0007',parkm='seta_0008',bonnet='setb_0000',nose_a='setb_0001',nose_b='setb_0002',nose_c='setb_0003')
OLD={'seta_0000':'near_0000','seta_0001':'close_0000','seta_0002':'door_0000','seta_0003':'two_0000'}
def plate(n):
    if n not in _pl:
        q=NM.get(n,n); c=[RAWP+q+'.jpg',RAWP+'test_'+q+'.jpg',RAWP+'test_'+OLD.get(q,'x')+'.jpg']; p=next((x for x in c if os.path.exists(x)),None)
        im=cv2.imread(p) if p else np.full((H,W,3),(120,150,165),np.uint8); im=im if im.shape[1]==W else cv2.resize(im,(W,H),interpolation=cv2.INTER_CUBIC)
        if len(_pl)>18: _pl.pop(next(q for q in _pl if isinstance(q,str) and q not in('pp','mv','shm','skn')))
        for q,(x0,x1,y0,y1,k) in FULL.items():                                              # somebody sits in that chair: no sun comes through the slats of its shadow
            if n in q and p: r=im[y0:y1,x0:x1]; o=cv2.morphologyEx(r,cv2.MORPH_OPEN,np.ones((1,k),np.uint8)); m=np.zeros(r.shape[:2],np.float32); m[k//3:-k//3,k//3:-k//3]=1; m=cv2.GaussianBlur(m,(0,0),k/6)[...,None]; im=im.copy(); im[y0:y1,x0:x1]=np.clip(r*(1-m)+o*m,0,255).astype(np.uint8)
        _pl[n]=im
    return _pl[n]
# ---------------------------------------------------------------- acting
class Sm(dict): pass
def ease(u): u=min(1,max(0,u)); return u*u*(3-2*u)
def out(u): u=min(1,max(0,u)); return 1-(1-u)**3
def over_(u): u=min(1,max(0,u)); return 1-math.exp(-5.5*u)*math.cos(u*7.5)*(1-u*.0) if u<1 else 1.
def mixv(a,b,u):
    if isinstance(a,(tuple,list)) and isinstance(b,(tuple,list)): return tuple(x+(y-x)*u for x,y in zip(a,b))
    if isinstance(a,(int,float)) and isinstance(b,(int,float)): return a+(b-a)*u
    return b if u>=.5 else a
def K(t,base,*keys):
    """keys: (time, move seconds, changes[, 'over'|'snap']). Each change starts from wherever the last one left him"""
    P=dict(base)
    for k in keys:
        t0,d,ch=k[:3]; e=k[3] if len(k)>3 else 'ease'
        if t<t0: break
        u=1. if d<=0 else (t-t0)/d; u={'ease':ease,'over':over_,'out':out}[e](u)
        for n,v in ch.items(): P[n]=mixv(P.get(n) if P.get(n) is not None else (P['yaw'] if n=='hy' else v),v,u)
    return P
def blink(P,t,times,d=.13):
    for b in times:
        if b<=t<b+d: P['eo']=(0.,0.)
    return P
def talk(P,t,items,nod=1.):
    """mouth, jaw and a small lift on every stressed word"""
    for t0,k,i in items:
        q=ln(k,i); f=int((t-t0)*30)
        if 0<=f<len(q['m']):
            P['mouth'],P['jaw']=q['m'][f],q['j'][f]
            for a in q['ac']:
                d=t-t0-a+.08
                if 0<=d<.5: b=math.sin(min(1,d/.5)*math.pi)*nod; P['bh']=P.get('bh',0)+.5*b; P['ht']=P.get('ht',0)-3*b if 'ht' in P else 0
    return P
S_=lambda **k:dict(P0,**k); KN=lambda **k:dict(P0,**SEIZA,**k) if not set(k)&set(SEIZA) else dict(dict(P0,**SEIZA),**k)
F_=lambda **k:dict(C.F0,**k)
def over(bg,*a,**k): return INKOVER(bg.copy(),*a,**k)
def lay(t,*fs,amp=.9):
    I=Ink(W,H,int(t*7)%3,amp)
    for f in fs: f(I)
    return I.a
def at(x,y,s,fn,*a,**k):
    def f(I):
        with I.push(x,y,k.pop('rot',0) if False else 0,sx=s): fn(I,*a,**k)
    return f
SUN=dict(am=(-59,26.3),am2=(-57,27.6),noon=(13.6,65),pm=(38,53),home=(-54.8,29.4))
def person(bg,a,foot,sun,k=.23,wall=None,al=.52,clip=None,sh=True,px=26):
    return people(bg,[(a,foot)],sun,k,wall,al,clip,sh,px)
def people(bg,A,sun,k=.23,wall=None,al=.52,clip=None,sh=True,px=26):
    """all the shadows first, then the drawings: nobody wears another one's shadow"""
    px=12 if wall in(50,60,62) else px
    if clip is not None: A=[((a.astype(np.float32)*clip[...,None]).astype(np.uint8),f) for a,f in A]
    if sh:
        for a,f in A: bg=shadow(bg,a,f,*sun,k=k,wall=wall,al=al,clip=clip)
    else: bg=bg.copy()
    for a,f in A: bg=over(bg,light(a,sun[0],px=px))
    return bg
def rim(a,w=3,col=PAPER,al=1.):
    """a hairline of bare paper round a dark figure on a dark door"""
    m=cv2.GaussianBlur(cv2.dilate(a[...,3],cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*w+1,)*2)),(0,0),.7).astype(np.float32)/255*al; o=a.astype(np.float32); k=1-o[...,3:]/255; o[...,:3]+=np.array(col,np.float32)*m[...,None]*k; o[...,3:]+=255*m[...,None]*k; return np.clip(o,0,255).astype(np.uint8)
def push(im,z,cx=W/2,cy=H/2,dx=0,dy=0):
    if abs(z-1)<1e-4 and not dx and not dy: return im
    return cv2.warpAffine(im,np.array([[z,0,cx-z*cx+dx],[0,z,cy-z*cy+dy]],np.float32),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
RUQ=eng.RUQ; ARB=eng.ARB
def word(im,s,x,y,size,col=PAPER,al=1.,sh=.45,font=RUQ,rot=0,scale=1.):
    """hand-lettered word, centred"""
    if al<=.01 or not s: return im
    a=eng.txt(s,font,int(size)); a=np.pad(a,40)
    if rot or scale!=1.: h,w=a.shape; a=cv2.warpAffine(a,cv2.getRotationMatrix2D((w/2,h/2),rot,scale),(w,h))
    h,w=a.shape; x0,y0=int(x-w/2),int(y-h/2); xa,ya,xb,yb=max(0,x0),max(0,y0),min(W,x0+w),min(H,y0+h)
    if xb<=xa or yb<=ya: return im
    m=a[ya-y0:yb-y0,xa-x0:xb-x0]*al; r=im[ya:yb,xa:xb].astype(np.float32)
    if sh: r*=1-(cv2.GaussianBlur(m,(0,0),7)*sh)[...,None]
    im=im.copy(); im[ya:yb,xa:xb]=np.clip(r*(1-m[...,None])+np.array(col,np.float32)*m[...,None],0,255).astype(np.uint8); return im
D_=str.maketrans('0123456789','٠١٢٣٤٥٦٧٨٩'); ar=lambda n:str(n).translate(D_)
# ---------------------------------------------------------------- small actors in wide shots
def ragab_(t,turn=0.,sleep=True,**k):
    P=F_(turn=turn,hr=9+2*math.sin(t*1.5) if sleep else 0.,eo=(0.,0.) if sleep else (1.,1.),steam=t,fill=.8,**k); return P
WX,WY,WS,_=pj('lock',(-.2,-.95,PV)); RX,RY,RS_,_=pj('lock',(.95,-.95,PV))
def pasted(n,src,box,skip=()):
    """a plate with the chair laid in from its own render: the same light, only the strip round it"""
    k='ch_'+n
    if k not in _h:
        a=plate(n).astype(np.float32); b=plate(src).astype(np.float32); x0,x1,y0,y1=box; m=np.zeros((H,W),np.float32); m[y0:y1,x0:x1]=1; m=cv2.erode(np.pad(m,1,mode='edge'),np.ones((13,13)))[1:-1,1:-1]; m=np.maximum(cv2.GaussianBlur(m,(0,0),3.),0); m[y0+20:,W-1]=m[y0+20:,W-24] if x1==W else m[y0+20:,W-1]
        if x1==W: m[:,W-24:]=m[:,W-25:W-24]
        if y1==H: m[H-24:]=m[H-25:H-24]
        _h[k]=np.clip(a*(1-m[...,None])+b*m[...,None],0,255).astype(np.uint8)
    return _h[k]
NRX,NRY,NRS,_=pj('near',(.95,-.95,PV)); NRX+=46
def nearp(t):
    """his place on the kerb, waist up, with the neighbour asleep at the edge of the picture"""
    k=('nr',int(round(t*15)))
    if _h.get('nk')!=k: _h['nk']=k; a=light(lay(t,at(NRX,NRY,NRS,C.ragab,ragab_(t))),SUN['am'][0],px=44); _h['ni']=over(pasted('near','chn_0000',(1480,W,300,H)),cv2.GaussianBlur(a,(0,0),1.1))
    return _h['ni']
CRX,CRY,CRS,_=pj('nose',(.95,-.95,PV))
def nosep(n,t,eyes_=False):
    """the car's face, with the neighbour in his chair behind it, soft as everything behind the car is"""
    i='abc'.index(n[-1]); k=('cr',n,int(round(t*15)),eyes_)
    if _h.get('ck')!=k:
        m=plate('chm_%04d'%i)[...,0].astype(np.float32); m=np.clip(m/max(60,m.max()*.92),0,1); im=pasted(n,'chc_%04d'%i,(860,1500,330,760)); I=Ink(W,H,int(t*7)%3,.6)
        with I.push(CRX,CRY,0,CRS*.86,CRS): C.ragab(I,ragab_(t,.45,sleep=not eyes_,px=.4))
        a=cv2.GaussianBlur(light(I.a,-54.8,px=16),(0,0),1.5).astype(np.float32)*(1-m[...,None]); _h['ck']=k; _h['ci']=over(im,np.clip(a,0,255).astype(np.uint8))
    return _h['ci']
WIN=dict(home=((905,801),(1037,714),(1158,710),(1172,801)),park=((901,789),(1031,701),(1154,697),(1170,789)),nose=((1272,555),(1362,463),(1656,463),(1640,560)))
def opening(k):
    if ('win',k) not in _pl: m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.round(np.array(WIN[k],float)*16).astype(np.int32)],255,cv2.LINE_AA,4); _pl[('win',k)]=m.astype(np.float32)[...,None]/255
    return _pl[('win',k)]
def driver(t,P,k='home',arm='rest',wag=0.,dy=0.,dx=0.,hold=False):
    """Hamada at the wheel: head and shoulders in the open window. The arm starts at his own shoulder, the elbow is on the sill, only the forearm is outside"""
    ox,oy=(1080,772) if k=='home' else (1077,760); S3=.335; I=Ink(W,H,int(t*7)%3,.6)
    with I.push(ox,oy+dy,0,S3): C.hamada_bust(I,P); C.hamada_head(I,P)
    if hold:                                                                              # both hands on the wheel while he drives
        with I.push(ox,oy+dy,0,S3): C.armb(I,(-104,70),(-176,120),(-262,60),'fist',ang=-150)
    o=opening(k); dk=np.zeros((H,W,4),np.float32); dk[...,3:]=o*255*.42; dk[...,:3]=o*np.array([30,28,26])*.42; a=over_layer(dk,I.a.astype(np.float32)*o); I=Ink(W,H,int(t*7)%3,.6)
    if arm:
        with I.push(ox,oy+dy,0,S3):
            if arm=='rest': C.armb(I,(-104,66),(-168,92),(-298,96),'relax',ang=176+3*math.sin(t*2))
            else: C.armb(I,(-104,66),(-206,84),(-232+16*wag,-58),arm,ang=-94+9*wag)
    b=I.a
    if dx: M=np.float32([[1,0,dx],[0,1,0]]); a,b=(cv2.warpAffine(q,M,(W,H)) for q in(a,b))
    return a,b
def over_layer(a,b):
    """one drawn layer on another, both kept transparent"""
    return np.clip(a*(1-b[...,3:]/255)+b,0,255).astype(np.uint8)
def merged(a,b):
    k=b[...,3:].astype(np.float32)/255; return np.clip(a.astype(np.float32)*(1-k)+b,0,255).astype(np.uint8)
def through(im,t,P,y=0.,x=1512,s=.27):
    """the same Hamada from the front, behind the windscreen: darker, greener, half lost in the reflections"""
    I=Ink(W,H,int(t*7)%3,.6)
    with I.push(x,541+y,0,s): C.hamada_bust(I,P); C.hamada_head(I,P)
    a=I.a.astype(np.float32)*opening('nose'); a[...,:3]*=np.array([.58,.74,.72]); return over(im.copy(),np.clip(a,0,255).astype(np.uint8),al=.80)
def near2():
    if 'nr2' not in _h: _h['nr2']=push(plate('near'),1.27,0,330)
    return _h['nr2']
def elsewhere(k):
    """another street corner, out of focus: the same wall is never behind two strangers"""
    if ('els',k) not in _pl:
        b=plate('clock_%04d'%(70,100)[k]); x,y,w=((1478,318,440),(0,318,420))[k]; h=int(w*9/16); c=cv2.resize(b[y:y+h,x:x+w],(W,H),interpolation=cv2.INTER_CUBIC); c=cv2.GaussianBlur(c,(0,0),9); g=np.random.default_rng(4).normal(0,1.6,(H,W,1)); _pl[('els',k)]=np.clip(c+g,0,255).astype(np.uint8)
    return _pl[('els',k)]
SHOTS=[]
def shot(f): SHOTS.append(f); return f
def wide_people(t,S,cat=None,rag=None,sx=None):
    fs=[at(RX,RY,RS_,C.ragab,rag or ragab_(t)),at(sx or WX,WY,WS,draw,S)]
    if cat: fs.append(cat)
    return lay(t,*fs,amp=.55)
@shot
def s01_wide():
    d=.9+L('s',0)+3.6; T=[(.9,'s',0)]; bg=plate('wait' if os.path.exists(RAWP+'wait.jpg') else 'test_wait_0000')
    c0,c1=1.3,5.0; cx=lambda t:-60+(WX-150+60)*min(1,(t-c0)/(c1-c0))
    def f(t):
        px=0. if t<c0+.9 else np.clip((cx(t)-WX)/420,-1,-.35); S=talk(KN(yaw=6.,eo=(.62,.62),px=px,py=.25 if t>c1 else 0.),t,T)
        cat=None
        if c0<t<c1: cat=at(cx(t),WY+14,WS*1.05,C.cat_walk,(t-c0)*9.,F_(px=.2))
        elif t>=c1: cat=at(WX-150,WY+14,WS*1.05,C.cat_sit,F_(turn=0.,px=0.,tail=math.sin(t*2)*.3,eo=(.9,.9) if not 5.9<t<6.05 else (0,0)))
        return push(person(bg,wide_people(t,S,cat),(WX,WY),SUN['am'],wall=50),1+.24*ease(t/d),WX-40,700)
    return dict(d=d,f=f,say=T,sfx=[(c0+i*.35,'paw',.25) for i in range(10)]+[(c1,'paw',.4)],amb='street')
@shot
def s02_close():
    d=.45+L('s',1)+.75; T=[(.45,'s',1)]; x,y,s,_=pj('close',(-.2,-.95,PV)); bg=push(plate('close'),1.06); b=d-.10
    def f(t): S=blink(talk(KN(yaw=9.,eo=(.60,.60),px=.0),t,T,1.3),t,[b],.3); return person(bg,lay(t,at(x,y,s,draw,S)),(x,y),SUN['am'],sh=False,px=60)
    return dict(d=d,f=f,say=T,sfx=[],amb='street')
def paper(t):
    if 'pp' not in _pl:
        r=np.random.default_rng(2); n=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),1.1)*3.2+cv2.resize(cv2.GaussianBlur(r.normal(0,1,(H//8,W//8)).astype(np.float32),(0,0),6),(W,H))*22; fb=np.zeros((H,W),np.float32)
        for _ in range(420): x,y=r.integers(0,W),r.integers(0,H); a=r.uniform(0,6.28); l=r.uniform(12,60); cv2.line(fb,(int(x),int(y)),(int(x+l*math.cos(a)),int(y+l*math.sin(a))),1,1,cv2.LINE_AA)
        _pl['pp']=np.clip(np.array([214,228,235],np.float32)+(n-fb*7)[...,None],0,255).astype(np.uint8)
    return _pl['pp']
def disc(im,x,y,r,col=RED,seed=1,al=1.):
    """the sun: a full brush turned once, ragged where it ran dry"""
    a=np.linspace(0,2*math.pi,240,endpoint=False); g=np.random.default_rng(seed); w=np.zeros(240)
    for k in range(3,60): w+=g.normal(0,1)/k**.8*np.cos(k*a+g.uniform(0,6.28))
    rr=r*(1+.006*w+.012*np.maximum(0,np.sin(a*1+2.2))*g.normal(0,1,240)); I=Ink(W,H,0,0); I.poly(np.c_[x+rr*np.cos(a),y+rr*np.sin(a)],col,1.)
    dry=cv2.resize(cv2.GaussianBlur(g.normal(0,1,(H//2,W//2)).astype(np.float32),(0,0),1.2),(W,H)); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); dist=np.hypot(xx-x,yy-y)/r; m=np.clip(1-np.clip((dry*2.2-1.05+(dist-.90)*4.5),0,1)*(dist>.70),0,1); I.a=(I.a*(m*al)[...,None]).astype(np.uint8); return over(im.copy(),I.a)
_dc={}
def suncard(x,y,r,seed=1):
    k=(int(x),int(y),int(r),seed)
    if k not in _dc: _dc[k]=disc(paper(0),x,y,r,seed=seed)
    return _dc[k]
@shot
def s03_title():
    d=2.9
    def f(t):
        u=out(t/.22); im=suncard(1230,470,390*(.9+.1*u) if t<.22 else 390); I=Ink(W,H,int(t*7)%3,.7)
        with I.push(1290+(1-u)*260,18+(1-u)*10,0,.405,px=900,py=0): trace.draw(I)
        im=over(im.copy(),I.a); z=1+.35*(1-out((t-.30)/.16)); im=word(im,'سامي راي',500,400,228,INK,ease((t-.30)/.07),0,scale=min(1.35,z)) if t>.3 else im
        if t>1.05: k=ease((t-1.05)/.2); im=word(im,'خمس دقايق',500,690,112,RED,k,0)
        if t>1.2: I=Ink(W,H,0,.7); I.stroke([(330,560),(500,548),(690,558)],13,a=.1,b=.1); im=over(im,I.a,al=ease((t-1.2)/.15))
        return push(im,1+.012*t)
    return dict(d=d,f=f,say=[],sfx=[(.0,'whoosh',.5),(.30,'taiko',1.),(1.05,'taiko2',.8)],amb=None)
@shot
def s04_memory():
    a0=.35; a1=a0+L('c',0)+.30; g0=a1+L('c',1)-.15; d=g0+2.6; T=[(a0,'c',0),(a1,'c',1)]; bg=plate('test_wait_0000'); pk=plate('park'); m=plate('parkm')[...,0].astype(np.float32); m=np.clip(m/max(60,m.max()*.9),0,1); m=cv2.GaussianBlur(cv2.dilate(m,np.ones((3,3))),(0,0),.8)
    rt=np.clip(pk.astype(np.float32)/np.maximum(bg,6),.25,1.15); no=cv2.dilate(m,np.ones((9,9)))[...,None]; yy=np.arange(H)[:,None,None]; rt=np.where((yy>690)&(no<.5),rt,1.); rt=cv2.GaussianBlur(np.where((yy>690),np.where(no>.5,.30,rt),1.),(0,0),1.5).astype(np.float32)      # the car's shadow, as a ratio
    x0,y0,s0,_=pj('lock',(-2.55,-.95,PV))
    def f(t):
        q=max(0,t-g0); dx=-(260*q*q+1500*q**3); v=520*q+4500*q*q; b=min(260,v/30*.8)
        S=K(t,S_(yaw=-52.,hy=-40.,px=-.3,L=(70,470,120),R=(-70,470,120),hl='flat',hr_='flat',eo=(.8,.8)),(a1-.1,.45,dict(bow=33.,ht=2.)),(g0+1.25,.55,dict(bow=0.)),(g0+1.95,0,dict(eo=(1.1,1.1))))
        hm=talk(F_(smile=.8,turn=-.55,px=-.4,hr=-4+3*math.sin(t*5)),0,[]); hm['mouth']='E' if int(t*7)%3 else 'A'; hm['jaw']=.75
        if t>a1: hm.update(turn=-.2)
        ham,ex=driver(t,hm,'park','5' if t>a1+.55 else 'open',math.sin(t*9))
        car=np.dstack([pk.astype(np.float32)*m[...,None],m*255]); car=over(over(car.astype(np.uint8)[...,:3],np.zeros((1,1,4),np.uint8)),light(ham,-59)); al=np.maximum(m*255,ham[...,3]).astype(np.uint8); car=over(car,light(ex,-59)); al=np.maximum(al,ex[...,3]); car=np.dstack([car,al]).astype(np.uint8)
        im=person(bg,lay(t,at(RX,RY,RS_,C.ragab,ragab_(t)),amp=.55),(RX,RY),SUN['am'],wall=50); im=person(im,lay(t,at(x0,y0,s0,draw,S),amp=.55),(x0,y0),SUN['am'],wall=50)
        if dx>-2300:
            M=np.array([[1,0,dx],[0,1,0]],np.float32); r2=cv2.warpAffine(rt,M,(W,H),borderValue=(1,1,1)); c2=cv2.warpAffine(car,M,(W,H))
            if b>2: kz=(int(b)|1,1); r2=cv2.blur(r2,kz); c2=cv2.blur(c2,kz)
            im=over(np.clip(im.astype(np.float32)*r2,0,255).astype(np.uint8),c2)
        if q>.1:                                                                              # brush dust
            I=Ink(W,H,int(t*7)%3,1.)
            for i in range(6):                                                                # curls, the way a brush draws dust
                p=q-.10-i*.06
                if 0<p<1.0: r=(30+58*out(p))*(1-.22*(i%3)); X=1500-i*165-90*p; Y=1000-70*out(p)-(i%2)*30; th=np.linspace(.4,.4+7.6*min(1,p*3+.2),22); I.part('d%d'%i).stroke([(X-r*(1-j/30)*math.cos(g),Y-r*.72*(1-j/30)*math.sin(g)) for j,g in enumerate(th)],15,PAPER,al=(1-p)**.7*.95,a=.15,b=.1,peak=.5)
            im=over(im,I.a)
        g=im.astype(np.float32); l=g.mean(2,keepdims=True); g=(g*.55+l*.45)*np.array([.80,.98,1.12])+6; return np.clip(g*(1-memv()*.5),0,255).astype(np.uint8)
    return dict(d=d,f=f,say=T,sfx=[(0,'whoosh',.35),(g0-.55,'engine',.6),(g0,'skid',.7),(g0+.1,'carpass',.8)],amb='street',fps=30,mem=1)
def memv():
    if 'mv' not in _pl: yy,xx=np.mgrid[0:H,0:W].astype(np.float32); _pl['mv']=np.clip(((xx-W/2)/(W*.56))**4+((yy-H/2)/(H*.56))**4,0,1)[...,None]
    return _pl['mv']
@shot
def s05_count():
    n0=.30+L('c',2)*.5; d=n0+5*.27+2.0; T=[(.25,'c',2)]; x,y,s,_=pj('near',(-.2,-.95,PV)); bg=plate('near'); cl=[n0+.35+i*.27 for i in range(5)]
    def f(t):
        n=sum(t>=c for c in cl); S=K(t,KN(yaw=4.,eo=(.7,.7),lp=(.9,-.55,-.5)),(n0,.22,dict(R=(-215,742,110),rp=(-1.,-1.,0.)),'over'),(cl[-1]+.95,.3,dict(R=(-74,452,150)))); S['hr_']=str(n) if n and t<cl[-1]+1.05 else ('fist' if t<cl[-1]+.9 and t>n0 else 'flat'); S['ra']=-2 if n else 0; S['flipR']=1
        if n and t<cl[-1]+.9: S['px'],S['py']=-.55,-.2; S['hr']=(-3 if n%2 else 2)*(t-cl[n-1]<.12)
        im=person(nearp(t),lay(t,at(x-150,y,s,draw,talk(blink(S,t,[cl[-1]+1.05]),t,T))),(x-150,y),SUN['am'],sh=False,px=44)
        if n and t<cl[-1]+.55: q=t-cl[n-1]; im=word(im,ar(n),1400,470,430,PAPER,1.,.35,scale=1+.25*math.exp(-q*22))
        elif n>=5: q=t-cl[-1]-.55; im=word(im,'٥ × ٦٠',1360,370,210,PAPER,1.,.35); im=word(im,'= ٣٠٠',1348,600,270,RED if q>.3 else PAPER,ease((q-.28)/.06),.35,scale=1+.25*math.exp(-max(0,q-.3)*20)) if q>.28 else im
        return im
    return dict(d=d,f=f,say=T,sfx=[(c,'tok',.8) for c in cl]+[(cl[-1]+.55,'tok2',.7),(cl[-1]+.85,'taiko2',.5)],amb='street')
@shot
def s06_clock():
    d=5.9; ct=[(0,None,''),(.7,-150,'sit'),(1.7,None,''),(2.3,190,'sit'),(3.4,None,''),(4.1,-150,'sit'),(5.2,None,'')]
    def f(t):
        i=min(180,int(round(t/d*180))); bg=plate('clock_%04d'%i); u=i/180; q=u*u*(3-2*u); az=-72+138*q; el=24+44*math.sin(math.pi*min(1,.08+q*.86)); S=KN(yaw=6.,eo=(.55,.55)); cx=[c for c in ct if c[0]<=t][-1][1]
        g=int(t*1.4)%4; R=ragab_(t*3,turn=(-.3,.2,0,.3)[g],sleep=g in(0,2)); R['fill']=(.9,.6,.3,.9)[g]; R['hr']=(10,0,-9,2)[g]
        fs=[at(RX,RY,RS_,C.ragab,R),at(WX,WY,WS,draw,S)]+([at(WX+cx,WY+14,WS*1.05,C.cat_sit,F_(tail=math.sin(t*9)))] if cx else []); im=bg
        for x,fn in((RX,fs[0]),(WX,fs[1]))+(((WX+cx,fs[2]),) if cx else ()): im=person(im,lay(0,fn,amp=.55),(x,WY if x!=RX else RY),(az,el),wall=50)
        n=int(298*ease(t/d*.98+.01)); return word(im,ar(max(1,n)),300,930,190,PAPER,1.,.6)
    return dict(d=d,f=f,say=[],sfx=[(i*.5,'tok',.35+.02*i) for i in range(12)]+[(.5,'broom',.5),(1.5,'broom',.5),(2.5,'shutter',.4),(3.6,'gasman',.5),(4.6,'broom',.5)],amb='fast',fps=30)
@shot
def s07_fly():
    t0=3.35; d=t0+L('c',3)+2.15; T=[(t0,'c',3)]; x,y,s,_=pj('near',(-.2,-.95,PV)); bg=plate('near'); e=t0+L('c',3)
    def fp(t):
        if t<1.9: u=ease((t-.7)/1.2); return(1500-440*u+50*math.sin(t*11),180+104*u+60*math.sin(t*8.3)*(1-u)),False
        if t<2.75: return(1060,284+0*t),True
        q=t-2.75; return(1060+900*q*q+300*q,284-260*q+40*math.sin(q*18)),False
    def f(t):
        S=K(t,KN(yaw=6.,eo=(.6,.6)),(1.0,.3,dict(px=.75,py=-.4)),(1.9,.12,dict(px=.42,py=-1.,eo=(.8,.8))),(2.75,.2,dict(px=.8,py=-.6)),(3.1,.12,dict(px=0.,py=0.,eo=(.62,.62))),(e+.35,.22,dict(hy=62.,px=-.5)),(e+1.0,.24,dict(hy=-50.,px=.5)),(e+1.65,.24,dict(hy=6.,px=0.)))
        im=person(nearp(t),lay(t,at(x,y,s,draw,talk(S,t,T))),(x,y),SUN['am'],sh=False,px=44); p,r=fp(t)
        if .7<t<3.9: I=Ink(W,H,0,.4); I.push(p[0],p[1],0,1.25); C.fly(I,t,r); im=over(im,I.a)
        k=ease(t/.12)*(1-ease((t-1.3)/.18)); im=word(word(im,'٧:٠٥',400,400,250,PAPER,k,.6),'الصبح',400,630,130,PAPER,k,.6)
        if t>=t0+.05: return word(im,'٣٠٠',360,470,290,RED,1.,.35,scale=1+.3*math.exp(-(t-t0-.05)*20))
        return word(im,'٢٩٨' if t<2.2 else '٢٩٩',330,470,250,PAPER,ease((t-1.5)/.1),.4)
    return dict(d=d,f=f,say=T,sfx=[(0,'tok2',.5),(.75,'fly',.35),(1.9,'tik',.2),(2.75,'fly2',.35)],amb='soft')
@shot
def s08_one():
    d=.4+L('c',4)+1.35; T=[(.4,'c',4)]; x,y,s,_=pj('close',(-.2,-.95,PV)); bg=push(plate('close'),1.06); e=.4+L('c',4)
    def f(t):
        S=talk(KN(yaw=4.,eo=(.62,.62)),t,T); k=e+.25; S['tw']=0.
        for q in(0,.14,.5): 
            if k+q<=t<k+q+.07: S['eo']=(.62,.30); S['tw']=2.5
        im=person(bg,lay(t,at(x,y,s,draw,S)),(x,y),SUN['am'],sh=False,px=60); o1=.4+ln('c',4)['w'][1][1]
        return word(im,'٣٠٠',1640,610,190,PAPER,1.,.4) if t<o1 else word(im,'٣٠١',1640,610,250,RED,1.,.35,scale=1+.3*math.exp(-(t-o1)*20))
    return dict(d=d,f=f,say=T,sfx=[(e+.25,'tik',.25),(e+.39,'tik',.25),(e+.75,'tik',.25)],amb='soft')
def grip(I,K_,side):
    """only the hand of an arm that is already drawn, laid over what it holds"""
    P=K_.P; sg=1 if side=='L' else -1; sh=np.array(K_.up((sg*118,738,0))); q=P[side]; q=np.array(q if q[1]<=-900 else (q[0],q[1]+P['dy'],q[2]) if P['legs']=='seiza' and q[1]<500 else K_.up(q),float); el,w=SM.ik(sh,q,SM.UA,SM.FA,SM.rot_pole(K_,P['lp' if sg>0 else 'rp'])); e2,w2=K_.pj(el)[:2],K_.pj(w)[:2]; u=(w2-e2)/max(1e-3,np.hypot(*(w2-e2)))
    I.part('grip'+side); SM.hand(I,P['hl' if sg>0 else 'hr_'],w2-u*4,P.get('ang'+side),1.,P.get('flipL' if sg>0 else 'flipR') or 1)
def hatat(I,K_,p,tilt,yaw,s=1.): c=K_.pj(p); return hat(I,c[:2],yaw,tilt,0,R=196*s,H=128*s,pitch=K_.P['pitch'])
@shot
def s09_dead():
    e=.35+L('c',5); d=e+3.5; T=[(.35,'c',5)]; x,y,s,_=pj('near',(-.2,-.95,PV)); bg=plate('near'); a,b=e+.35,e+1.35
    def f(t):
        off=t>a+.25; u=min(1,max(0,(t-a-.25)/.95)); u1=out(u/.36); u2=ease((u-.32)/.68); S=K(t,KN(yaw=0.,eo=(.55,.55)),(a-.05,.3,dict(L=(150,905,60),R=(-150,905,60),lp=(1,-.8,-.2),rp=(-1,-.8,-.2))),(b,.0,{}),(b+.1,.5,dict(eo=(0.,0.),ht=17.,py=.6))); S=talk(S,t,T)
        if off: g=(0,914+190*u1-544*u2,4+70*u1+141*u2); u=u2; S['hat']=0; sp=mixv(150,186,u); S['L']=(sp,g[1]+30*u,g[2]+34*u); S['R']=(-sp,g[1]+30*u,g[2]+34*u); S['hl']=S['hr_']='fist'; S['angL'],S['angR']=mixv(-60.,128.,u),mixv(-120.,52.,u); S['dy']=SEIZA['dy']
        def me(I):
            if not off: S['hl']=S['hr_']='fist' if t>a+.1 else 'relax' if t>a else 'flat'; S.update(dict(angL=-60.,angR=-120.) if t>a+.1 else {}); K_=draw(I,S) or Sk(S); [grip(I,Sk(S),q) for q in 'RL'] if t>a+.1 else None; return
            g2=(g[0],g[1]-SEIZA['dy']*0,g[2]); K_=draw(I,S) or Sk(S); hatat(I,K_,K_.up(g2),5+16*u,0.,.96); [grip(I,Sk(S),q) for q in 'RL']
        return push(person(nearp(t),lay(t,at(x,y,s,me)),(x,y),SUN['am'],sh=False,px=44),1+.20*ease(t/d),960,430)
    return dict(d=d,f=f,say=T,sfx=[(a+.25,'cloth',.4),(b+.15,'bell',.8)],amb='soft',fps=30)
@shot
def s10_phone():
    a=.3+L('c',6); r=a+2.3; d=r+L('c',7)+.75; T=[(.3,'c',6),(r,'c',7)]; x,y,s,_=pj('close',(-.2,-.95,PV)); y=y+352*s; bg=plate('close'); z=r+L('c',7)+.41
    def f(t):
        S=K(t,S_(yaw=16.,hy=26.,eo=(.55,.55),px=-.2,L=(132,820,40),hl='phone',la=-22.,lp=(1.,-.7,.1),holdL=C.phone_in),(a+.5,.2,dict(px=.5,py=-.4)),(r-.35,.12,dict(px=0.,eo=(1.,1.),py=0.)),(r-.05,.18,dict(hy=0.,yaw=8.,ht=1.)))
        g=max(0,t-z); S['eo']=(1.15,1.15) if g>0 else S['eo']; dy=30*ease(g/.12)-1500*ease((g-.12)/.34) if g>0 else 0; dx=-420*ease((g-.12)/.36)                       # up off his knees and out of the picture
        return person(bg,lay(t,at(x+dx,y+dy,s,draw,talk(blink(S,t,[1.2]),t,T))),(x,y),SUN['am'],sh=False,px=60)
    return dict(d=d,f=f,say=T,sfx=[(a+.25,'ring',.35),(a+1.35,'ring',.35),(r-.35,'click',.5),(z+.1,'cloth',.5)],amb='soft',fps=30)
@shot
def s11_door():
    a=.35; b=a+L('h',0); lk=b+.55; ct=lk+1.35; s3=ct+3.15; h1=s3+L('s',3)+.45; d=h1+L('h',1)+.35; T=[(s3,'s',3)]; HT=[(a,'h',0),(h1,'h',1)]; x,y,s,_=pj('door',(-1.575,-.95,PV)); rx,ry,rs_,_=pj('door',(.95,-.95,PV)); bg=plate('door'); gx=-300.
    def f(t):
        S=K(t,S_(yaw=0.,hy=0.,L=(132,820,40),hl='phone',la=-22.,lp=(1.,-.7,.1),holdL=C.phone_in,R=(-120,440,60),hr_='relax',eo=(.62,.62)),(b+.25,0,dict(eo=(.85,.85))),(lk,.2,dict(hy=-58.,px=.4)),(lk+.62,.24,dict(hy=58.,px=-.4)),
            (ct,.38,dict(dy=-200.,lean=-24.,hy=22.,px=-.5,py=.8,R=(gx,475.,70),fl=(120,0,20),fr=(-150,0,30),hr_='fist')),(ct+.55,.42,dict(dy=0.,lean=0.,R=(-300,735.,90),rp=(-1,-.8,0),hy=20.,px=-.7,py=.0)),(ct+1.05,.3,dict(ht=-6.,hr=-14.,py=.5,px=-.8,lean=-6.)),(ct+1.85,.42,dict(dy=-200.,lean=-24.,hr=0.,ht=5.,R=(gx,475.,70))),(ct+2.4,.38,dict(dy=0.,lean=0.,hy=0.,px=0.,py=0.,R=(-120,440,60),hr_='relax',eo=(.6,.6))),(h1+L('h',1)*.45,.12,dict(eo=(.34,.34))))
        S=talk(S,t,T); held=ct+.40<=t<ct+2.24; K_=Sk(S); w=K_.pj(K_.up(S['R'])); cp=F_(eo=(1.,1.),px=0.); rg=lay(t,at(rx,ry,rs_,C.ragab,ragab_(t)),amp=.7); sm=rim(lay(t,at(x,y,s,draw,S),amp=.7),2,al=.8); ct_=Ink(W,H,int(t*7)%3,.7); hd=Ink(W,H,int(t*7)%3,.7)
        with ct_.push(x,y,0,s):
            if not held:
                with ct_.push(gx-40,6,0,1.12): C.cat_sit(ct_,dict(cp,tail=.3*math.sin(t*3)))
            else:
                with ct_.push(w[0]-14,w[1]+112,0,1.12): C.cat_held(ct_,dict(cp,eo=(1.05,1.05),px=.3),sw=math.sin((t-ct)*5)*.8*math.exp(-(t-ct-.5)*1.2),st=float(np.clip((-w[1]-106)/1.12/262,.3,1.)))
        cat=rim(ct_.a,2,al=.75)
        if held:
            with hd.push(x,y,0,s): arm(hd,K_,'R')
        im=people(bg,[(rg,(rx,ry)),(cat,(x+gx*s,y)),(sm,(x,y))],SUN['am'],k=.19,wall=63)
        if held: im=over(over(im,light(hd.a,-59)),light(cat,-59))
        return bubble(im,t,HT,x+178*s,y-(905+S['dy'])*s)
    return dict(d=d,f=f,say=T+[(q[0],q[1],q[2],'phone') for q in HT],sfx=[(lk,'cloth',.2),(lk+.62,'cloth',.2),(ct+.45,'meow',.45),(ct+2.25,'paw',.5)],amb='street')
def bubble(im,t,HT,x,y):
    """somebody on the other end of the line: small brush arcs, no words"""
    for a,k,i in HT:
        if a<=t<a+L(k,i):
            f=int((t-a)*30); j=ln(k,i)['j'][min(f,len(ln(k,i)['j'])-1)]; I=Ink(W,H,int(t*12)%3,1.2)
            for q in range(3):
                if j>.18+q*.24 or q==0: r=34+q*30; I.part('w%d'%q).stroke([(x+r*math.cos(g),y+r*math.sin(g)) for g in np.linspace(-.75,.35,5)],11,PAPER,a=.2,b=.2,peak=.5)
            im=over(im,I.a)
    return im
@shot
def s12_split():
    q0=.5; a=q0+L('s',19)+.30; b=a+L('h',2)+1.0; d=b+L('s',4)+.9; T=[(q0,'s',19),(b,'s',4)]; HT=[(a,'h',2)]; x,y,s,_=pj('near',(-.2,-.95,PV)); bg=plate('door'); g=(980,860)            # the cut leans like a blade
    def f(t):
        S=K(t,S_(yaw=-14.,hy=-18.,L=(132,820,40),hl='phone',la=-22.,lp=(1.,-.7,.1),holdL=C.phone_in,eo=(.8,.8),px=.6),(a+.1,.2,dict(eo=(.55,.55),px=.35)),(b-.45,.25,dict(eo=(.4,.4),px=.8)),(b+.1,.2,dict(hy=0.,px=0.)),(b+L('s',4)+.25,0,dict(eo=(.35,.35))))
        S.update(R=(-120,440,60),hr_='relax'); l=push(plate('near'),1.05,960,500); l=person(l,rim(lay(t,at(455,1080+520,1.46,draw,talk(S,t,T))),2,al=.8),(455,1600),SUN['am'],sh=False,px=44)
        r=np.empty_like(l); r[:]=RED; u=out(t/.25); I=Ink(W,H,int(t*7)%3,.9); h=talk(F_(turn=-.15,smile=.55 if t>a-.1 else .2,eo=(1.,1.) if t>q0+.6 else (.7,.7),px=.2+.5*(t>a+.9),hr=-7,sweat=t>a+L('h',2),low=560.),t,HT)
        if t>a+L('h',2): h.update(mouth='E',jaw=.5,smile=.8,px=.9 if int(t*2.2)%2 else -.9)
        with I.push(1420,450,0,1.28): C.hamada_bust(I,h); C.hamada_head(I,h); C.armb(I,(112,96),(214,160),(112,-20),'phone',hold=C.phone_in,ang=-115,flip=-1)
        fl=max(0,math.sin((t-b-.2)*3.6)) if b+.2<t<b+.2+.87 else 0
        with I.push(1420,450,0,1.28): C.armb(I,(-112,96),(-214,196),(-268,292-9*fl),'fist',ang=122)
        th=math.radians(7*fl); hx,hy=-363,-81; px_,py_=1420-268*1.28,450+(292-9*fl)*1.28                 # the pan turns about the fist that holds it
        with I.push(px_-(hx*math.cos(th)-hy*math.sin(th)),py_-(hx*math.sin(th)+hy*math.cos(th)),7*fl,-1.2,1.2):
            C.pan(I,t,3 if not fl else 2)
            if fl: 
                with I.push(66,-190*fl,360*(t-b-.2)/.87,1): I.fill([(48*math.cos(a_),20*math.sin(a_)) for a_ in np.linspace(0,6.28,12,endpoint=False)],PAPER,3); I.fill([(-17,-2),(0,-15),(17,-2),(0,5)],(40,150,240),3)
        for k in range(5): p=(t*.55+k*.2)%1; I.part('st%d'%k).stroke([(1150+k*80+16*math.sin(p*7+k+j),840-p*250-j*34) for j in range(5)],16*(1-p)+3,PAPER,a=0,b=0,peak=.5,al=.5*(1-p))
        r=over(r,I.a); ed=W+60-(W+60-g[0])*u; q=np.array([(ed+130,-10),(W+400,-10),(W+400,H+10),(ed-130,H+10)],float); m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.round(q*16).astype(np.int32)],255,cv2.LINE_AA,4); k=m[...,None].astype(np.float32)/255; im=(l*(1-k)+r*k).astype(np.uint8); I=Ink(W,H,int(t*7)%3,1.5); I.stroke([(ed+140,-40),(ed+20,H*.45),(ed-140,H+40)],30,a=.8,b=.7,peak=.5); return over(im,I.a)
    return dict(d=d,f=f,say=T+[(a,'h',2,'phone2')],sfx=[(0,'swish',.5),(.1,'fry',.6,d-.1),(b+.25,'whip',.3),(b+1.05,'fryhit',.6)],amb=None)
@shot
def s13_ragab():
    a=.4; q1=a+L('s',5)+.75; r1=q1+L('s',6)+.55; q2=r1+L('r',0)+.45; r2=q2+L('s',7)+.5; q3=r2+L('r',1)+.45; d=q3+L('s',8)+.35; T=[(a,'s',5),(q1,'s',6),(q2,'s',7),(q3,'s',8)]; R=[(r1,'r',0),(r2,'r',1)]; x,y,s,_=pj('two',(-.32,-.95,PV)); rx,ry,rs_,_=pj('two',(.95,-.95,PV)); bg=plate('two')
    def f(t):
        S=K(t,KN(yaw=-38.,hy=-8.,eo=(.6,.6)),(a+L('s',5)+.1,.35,dict(hy=-52.,yaw=-46.,px=.3,py=-.2)),(q1-.1,.25,dict(bow=9.)),(r1+.35,.2,dict(bow=3.)),(r1+L('r',0),.2,dict(eo=(.9,.9))),(q2-.1,.25,dict(bow=13.,eo=(.65,.65))),(r2+.3,.2,dict(bow=5.)),(q3-.1,.3,dict(bow=20.,px=.5)))
        P=talk(F_(turn=-.5,px=-.5,steam=t,fill=.8,spoon=t*7 if t<r1-.25 or r1+1.<t<r2-.2 or t>r2+1. else 0.),t,R); P['eo']=(0,0) if (t%3.1)<.13 else (.8,.8)
        if t<q1+.35: P.update(turn=-.05,px=0.,eo=(.5,.5))
        return people(bg,[(lay(t,at(rx,ry,rs_,C.ragab,P)),(rx,ry)),(lay(t,at(x,y,s,draw,talk(S,t,T))),(x,y))],SUN['am2'],k=.178,wall=91,px=36)
    st=[]; t=.2
    while t<d: 
        if t<r1-.25 or r1+1.<t<r2-.2 or t>r2+1.: st.append((t,'spoon',.28))
        t+=.45
    return dict(d=d,f=f,say=T+R,sfx=st,amb='street')
@shot
def s14_ragab_close():
    a=1.75; d=a+L('r',2)+.9; T=[(a,'r',2)]; bg=push(plate('two'),1.9,1246,470); x,y=1130,1560
    def f(t):
        P=K(t,F_(turn=-.35,px=-.4,steam=t,fill=.75,eo=(.8,.8),glass_y=0.),(.15,.55,dict(glass_y=250.)),(1.25,0,dict(glasses=False,eo=(1.,1.))),(1.4,.3,dict(bh=-.8))); P['glasses']=t<1.0; P['tea']=t<.75; P.setdefault('rh2','flat')
        if .75<=t<1.5: u=ease((t-.75)/.25) if t<1.0 else 1-ease((t-1.15)/.35); P['Rh']=mixv((92,-276),(86,-640),u); P['rh2']='pinch'
        P=talk(P,t,T)
        def me(I):
            C.ragab(I,P)
            if 1.0<=t: u=ease((t-1.0)/.45); g=mixv((0,-668),(0,-768),u); I.push(*g,-3*u); [I.stroke([(q*31+28*math.cos(z),28*math.sin(z)) for z in np.linspace(0,6.6,22)],6,a=1,b=1) for q in(-1,1)]; I.stroke([(-5,-4),(5,-4)],7,a=1,b=1); [I.stroke([(q*58,-4),(q*70,4+6*u),(q*76,16+14*u)],6,a=1,b=.6) for q in(-1,1)]; I.pop()
        S=K(t,KN(yaw=-46.,hy=-52.,bow=20.,px=.5,py=-.2,eo=(.65,.65)),(1.3,.3,dict(bow=12.)),(a+.4,.4,dict(eo=(.85,.85)))); b_=person(bg,lay(t,at(-120,y,1.75,draw,S)),(-120,y),SUN['am2'],sh=False,px=50)
        return person(b_,lay(t,at(x,y,1.75,me)),(x,y),SUN['am2'],sh=False,px=50)
    return dict(d=d,f=f,say=T,sfx=[(.65,'glass',.6),(1.05,'tik',.4)],amb='soft')
@shot
def s15_name():
    d=.55+L('s',9)+1.3; T=[(.55,'s',9)]; x,y,s,_=pj('close',(-.2,-.95,PV)); bg=push(plate('close'),1.06)
    def f(t): S=K(t,KN(yaw=-40.,hy=-44.,eo=(.8,.8),px=.4),(.35,.35,dict(hy=6.,yaw=0.,px=0.,eo=(.5,.5),py=.2)),(.55+L('s',9)+.3,.3,dict(ht=16.))); return person(bg,lay(t,at(x,y,s,draw,talk(S,t,T))),(x,y),SUN['am'],sh=False,px=60)
    return dict(d=d,f=f,say=T,sfx=[],amb='soft')
def walkpose(ph,yaw=62.,tired=0.):
    """one step per pi; left and right swap; the body rides the legs"""
    def foot(p): s=math.sin(p); return 175*s,max(0,math.cos(p))*62*(1-.4*tired)
    z1,h1=foot(ph); z2,h2=foot(ph+math.pi); b=abs(math.sin(ph)); sw=math.sin(ph)
    return S_(yaw=yaw,fl=(60,h1,z1),fr=(-60,h2,z2),dy=-26*b-6,L=(120,520-20*sw,60-95*sw),R=(-120,520+20*sw,60+95*sw),hl='fist',hr_='fist',bow=4+12*tired,ht=5+9*tired,eo=(.6-.2*tired,)*2,hr=2.5*sw*(1+tired))
def street(i,k):
    """k=0 his own door; the others: down the road, mirrored, another shopkeeper's paint"""
    b=plate('clock_%04d'%i)
    if not k: return b
    if k in(1,2,4):
        if 'shm' not in _pl:                                                                 # where the shutter is, read off the noon picture, chair and wall left alone
            n=plate('clock_0090').astype(np.float32); d=n[...,0]-n[...,2]; m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array(((1077,361),(1440,361),(1432,747),(1074,747)),np.int32)],255); q=m.astype(np.float32)/255; q[612:850,1100:1230]*=(np.clip((d-5)/5,0,1)*np.clip((172-n[...,1])/14,0,1))[612:850,1100:1230]; q[309:362,1060:1469]=1; _pl['shm']=cv2.GaussianBlur(q,(0,0),.9)[...,None]
        g=np.array({1:(.66,.94,.72),2:(.42,.74,1.0),4:(.50,.56,.92)}[k],np.float32); f=b.astype(np.float32); l=f.mean(2,keepdims=True)*.6+f*.4; b=np.clip(f*(1-_pl['shm'])+l*g*_pl['shm'],0,255).astype(np.uint8)
    return cv2.flip(b,1) if k in(1,3) else b
def walkcut(t,c,day,tired,v,pl=0):
    """one cut of c seconds; day = where the sun is, 0..1"""
    i=int(day*180); bg=street(i,pl); fl=pl in(1,3); q=day*day*(3-2*day); az=-72+138*q; el=24+44*math.sin(math.pi*min(1,.08+q*.86)); az=-az if fl else az; x=(715 if not pl else 558 if fl else 1362)+v*(c/2-t); y=WY+22; ph=(x/WS)/(350/math.pi)
    im=people(bg,([(lay(0,at(RX,RY,RS_,C.ragab,ragab_(t)),amp=.55),(RX,RY))] if not pl else [])+[(lay(t,at(x,y,WS*1.02,draw,walkpose(-ph,62.,tired)),amp=.55),(x,y))],(az,el),wall=50); return push(im,1.52,480,430) if not pl else push(im,1.75,20 if fl else 1900,690)
WK=[(.62,.08,0.,600.,0),(.62,.30,.25,570.,1),(.62,.46,.5,520.,2)]; WK2=[(.80,.62,.85,400.,3),(.90,.84,1.2,330.,4)]
def walkrun(t,L_):
    for w in L_:
        if t<w[0]: return walkcut(t,*w)
        t-=w[0]
    return walkcut(L_[-1][0],*L_[-1])
wsteps=lambda t0,L_:[(t0+sum(w[0] for w in L_[:k])+j*121/w[3]+.03,'step',.5) for k,w in enumerate(L_) for j in range(int(w[0]*w[3]/121)+1) if j*121/w[3]+.03<w[0]-.03]
@shot
def s16_ask():
    n0=.15; a=n0+L('c',8)+.30; b=a+L('s',10)+.25; c=b+L('m',0)+.30; w1=c+sum(q[0] for q in WK); w=w1+.15; d=w+L('w',0)+.3; T=[(a,'s',10)]; x,y,s,_=pj('near',(-.2,-.95,PV)); bg=plate('near')
    def f(t):
        if c<=t<w1: return walkrun(t-c,WK)
        man=t<c; S=K(t,S_(yaw=-34.,hy=-38.,px=.4,L=(70,470,120),R=(-70,470,120),hl='flat',hr_='flat'),(a-.1,.25,dict(bow=9.,ht=-5.)),(b+.1,.3,dict(bow=0.,ht=2.,eo=(.8,.8)))) if man else S_(yaw=34.,hy=38.,px=-.4,eo=(.7,.7),ht=0.,L=(70,470,120),R=(-70,470,120),hl='flat',hr_='flat'); S=talk(S,t,T); q=t-(b if man else w); P=F_(turn=-.4 if man else .4,px=-.5 if man else .5,smile=.6,up=over_((q-.02)/.3) if q>-.02 else 0.,side=1 if man else -1,wag=math.sin(t*14)*.6 if q>.1 else 0,mouth='X'); P=talk(P,t,[(b,'m',0)] if man else [(w,'w',0)])
        im=near2() if man else elsewhere(0); e_=1-out(t/.95) if man else 0.; sm=lay(t,at(560-620*e_ if man else 1370,1080+430-26*abs(math.sin(t*9.5))*(e_>.02),1.40,draw,S)); im=person(im,rim(sm,2,al=.8) if man else sm,(0,0),SUN['am'],sh=False,px=44); return person(im,lay(t,at(1330 if man else 600,640,1.42,C.passer,0 if man else 3,P)),(0,0),SUN['am'],sh=False,px=50)
    return dict(d=d,f=f,say=[(n0,'c',8)]+T+[(b,'m',0),(w,'w',0)],sfx=wsteps(c,WK)+[(b,'pop',.5),(w,'pop',.5)],amb='street',cuts=(c,w1))
@shot
def s17_hour():
    wt=sum(q[0] for q in WK2); a=wt+.25; b=a+L('s',11)+.35; d=b+L('m',1)+.25; T=[(a,'s',11)]; bg=plate('near')
    def f(t):
        if t<wt: return walkrun(t,WK2)
        S=talk(S_(yaw=-30.,hy=-34.,px=.4,eo=(.5,.5),bow=6.+2*math.sin(t*5),ht=-3.,hr=-3.,L=(70,470,120),R=(-70,470,120),hl='relax',hr_='relax'),t,T,.5); q=t-b; P=talk(F_(turn=-.4,px=-.5,smile=.7,up=over_((q-L('m',1)*.45)/.3) if q>L('m',1)*.45 else 0.,wag=math.sin(t*14)*.6),t,[(b,'m',1)])
        im=person(elsewhere(1),lay(t,at(560,1080+450,1.40,draw,S)),(0,0),SUN['am'],sh=False,px=44); return person(im,lay(t,at(1330,640,1.42,C.passer,5,P)),(0,0),SUN['am'],sh=False,px=50)
    return dict(d=d,f=f,say=T+[(b,'m',1)],sfx=wsteps(0,WK2)+[(b+L('m',1)*.45,'pop',.4)],amb='street')
@shot
def s18_faces():
    n=8; st=[0,.34,.64,.90,1.12,1.31,1.48,1.63]; g=1.80; d=g+1.9; order=[1,4,6,2,7,3,0,5]
    def f(t):
        if t<g:
            i=[k for k,q in enumerate(st) if q<=t][-1]; q=t-st[i]; sd=1 if i%2 else -1; im=suncard(960+sd*60,500,430,seed=i+3); P=F_(mouth='AEA'[int(q*12)%3],jaw=.9,smile=.6,turn=.25*sd,up=over_((q+.05)/.22),side=-sd,wag=math.sin(t*20),hr=4*sd); I=Ink(W,H,int(t*12)%3,1.1)
            with I.push(960-sd*30,650,0,1.75*(1+.10*math.exp(-q*16))): C.passer(I,order[i],P)
            im=over(im,I.a); return word(im,'خمس دقايق!',960+sd*590,235 if i%2 else 800,150,INK,1.,0,rot=7*sd,scale=1+.3*math.exp(-q*20))
        q=t-g; im=suncard(960,540,470,seed=20).copy(); I=Ink(W,H,int(t*12)%3,1.); z=.62; w=q*(1.1+1.6*q)
        for i in range(8):
            a=i*math.pi/4+w
            if math.sin(a)>.86: continue                                                  # nobody under his feet
            P=F_(mouth='AEOA'[(int(t*12)+i)%4],jaw=.9,smile=.6,up=1.,side=1 if i%2 else -1,wag=math.sin(t*18+i),px=-math.cos(a),py=-math.sin(a)); I.push(960+690*math.cos(a)*1.05,560+390*math.sin(a),0,z); C.passer(I,i,P); I.pop()
        k=int(t*15); S=S_(yaw=(k*47)%360-180,eo=(1.2,1.2),es=1.1,L=(210,700,60),R=(-210,700,60),hl='open',hr_='open',lp=(1,-1,0),rp=(-1,-1,0)); I.push(960,985,0,.80); draw(I,S); I.pop(); return push(over(im,I.a),1+.35*ease(q/1.9)**2,960,330)
    return dict(d=d,f=f,say=[],sfx=[(q,'crowd%d'%i,.75) for i,q in enumerate(st)]+[(g,'crowdall',1.),(g,'riser',.5)],amb=None,fps=15)
@shot
def s19_high():
    a=1.5; b=a+L('s',12)+.55; d=b+L('s',13)+1.3; T=[(a,'s',12),(b,'s',13)]; x,y,s,pt=pj('spot2',(.25,-3.15,0)); bg=plate('spot2'); ux,uy,us,up_=pj('spot2',(.95,-.95,PV))
    def rags(t):
        I=Ink(W,H,int(t*7)%3,.6); q=math.cos(math.radians(up_))
        with I.push(ux,uy,0,us,us*q):
            for a,b_,c in((-150,-196,0),(150,196,0),(-120,-128,-70),(120,128,-70)): I.fill([(a-13,-300,'c'),(a+13,-300,'c'),(b_+13,c,'c'),(b_-13,c,'c')],(232,230,226),5,smooth=False)
            C.ragab(I,ragab_(t))
        return I.a
    def f(t):
        S=K(t,S_(yaw=0.,pitch=pt*.62,eo=(.7,.7),L=(110,470,60),R=(-110,470,60),hl='relax',hr_='relax',ht=-40.,py=-.4),(b-.1,.3,dict(ht=2.,py=0.,eo=(.5,.5)))); im=people(bg,[(rags(t),(ux,uy)),(lay(t,at(x,y,s*1.05,draw,talk(S,t,T)),amp=.6),(x,y))],SUN['noon'],k=math.sin(math.radians(pt)),px=18); return push(im,1.22-.20*ease(t/d),x,y-120)
    return dict(d=d,f=f,say=T,sfx=[(.35,'gust',.35)],amb='wind',fps=30)
@shot
def s20_lesson():
    a=2.7; r=a+L('s',14)+.85; d=r+L('r',3)+.35; T=[(a,'s',14)]; R=[(r,'r',3)]; x,y,s,_=pj('two2',(-.36,-.95,PV)); rx,ry,rs_,_=pj('two2',(.42,-.95,PV)); bg=plate('two2')
    def f(t):
        S=K(t,KN(yaw=-20.,hy=14.,eo=(.5,.5),ht=9.,py=.4),(.55,.22,dict(hy=-46.,px=.5,py=.9,eo=(.85,.85),ht=5.)),(1.15,.2,dict(px=.7,py=-.5)),(1.65,.25,dict(hy=0.,px=0.,py=0.,eo=(.6,.6))),(2.2,0,dict(eo=(.5,.5))),(a-.15,.3,dict(ht=11.,py=.6,hy=8.)),(r-.25,.35,dict(hy=-44.,yaw=-34.,px=.5,py=-.3,ht=3.,eo=(.8,.8)))); P=talk(F_(turn=-.12,px=0.,steam=t,fill=.8,eo=(.75,.75)),t,R)
        if t>r-.5: P.update(turn=-.55,px=-.6)
        if (t%2.9)<.13: P['eo']=(0,0)
        return people(bg,[(lay(t,at(rx,ry,rs_,C.ragab,P)),(rx,ry)),(lay(t,at(x,y,s,draw,talk(blink(S,t,[2.1]),t,T))),(x,y))],SUN['pm'],k=.21,wall=140,px=44)
    return dict(d=d,f=f,say=T+R,sfx=[(.5,'tik',.2)],amb='soft')
@shot
def s21_pat():
    a=.3; k=a+L('r',4)-.62; d=a+L('r',4)+2.0; T=[(a,'r',4)]; x,y,s,_=pj('two2',(-.36,-.95,PV)); rx,ry,rs_,_=pj('two2',(.42,-.95,PV)); bg=push(plate('two2'),1.18,900,470); m=lambda X,Y:(900+(X-900)*1.18,470+(Y-470)*1.18); pats=[k,k+.5,k+1.0]
    def f(t):
        hit=0.
        for p in pats: q=t-p; hit=max(hit,math.exp(-q*7)*(q>=0))
        S=K(t,KN(yaw=-34.,hy=-44.,px=.5,py=-.3,ht=3.,eo=(.8,.8)),(k,.25,dict(hy=-14.,px=.2,py=.5,eo=(.55,.55))),(k+1.35,.4,dict(eo=(0.,0.)))); S['ht']+=9*hit; S['dy']-=12*hit
        u=ease((t-k+.55)/.45)*(1-ease((t-pats[-1]-.45)/.4)); nx=min([abs(t-p) for p in pats]); P=talk(F_(turn=-.55,px=-.5,steam=t,fill=.8,eo=(.8,.8),smile=.35*u),t,T); X,Y=m(x,y); RXx,RYy=m(rx,ry); tx=(X-RXx)/(rs_*1.18)+30; P['Lh']=mixv((-92,-276),(tx+62,-640-46*min(1,nx*5)),u); P['Le']=mixv((-164,-380),(-196,-560-22*min(1,nx*5)),u); P['Lh']=(P['Lh'][0]+40*math.sin(math.pi*u),P['Lh'][1]-150*math.sin(math.pi*u)); P['Le']=(P['Le'][0],P['Le'][1]-60*math.sin(math.pi*u)); P['lh']='flat'; P['La']=158. if u>.35 else None
        im=person(bg,lay(t,at(X,Y,s*1.18,draw,S)),(X,Y),SUN['pm'],sh=False,px=44); return person(im,lay(t,at(RXx,RYy,rs_*1.18,C.ragab,P)),(RXx,RYy),SUN['pm'],sh=False,px=44)
    return dict(d=d,f=f,say=T,sfx=[(p,'pat',.55) for p in pats],amb='soft',mus=(0,'warm'))
def homef(i):
    i=int(np.clip(i,0,62)); 
    while i>=0 and not os.path.exists(f'{RAWP}home_{i:04d}.jpg'): i-=1
    return plate('home_%04d'%i) if i>=0 else plate('test_home_0063')
def homem(i):
    p=f'{RAWP}homem_{int(np.clip(i,0,62)):04d}.jpg'
    if not os.path.exists(p): p=RAWP+'homem_0062.jpg'
    if os.path.exists(p): m=cv2.imread(p)[...,0].astype(np.float32); return np.clip(m/max(60,m.max()*.92),0,1)
    return np.zeros((H,W),np.float32)
HX=WX-88                                                            # he lands clear of the load
CARX=[476,425,377,331,290,256,223,192,164,140,117,97,79,64,50,39,29,21,14,9,4,1,-1,-3,-4,-4,-5,-5,-5,-6,-6,-6,-5,-5,-4,-3,-3,-2,-1,0]      # where the car is, frame by frame, measured on the render
@shot
def s22_home():
    hs=1.55; h=hs+.35; d=h+L('h',3)+.55; T=[(h,'h',3)]
    def f(t):
        i=int(t*30); im=homef(i); m=homem(i); S=K(t,KN(yaw=6.,hy=-36.,px=.8,eo=(.7,.7)),(.55,0,dict(legs='stand',dy=-120.,fl=(110,0,30),fr=(-110,0,-10),L=(150,560,90),R=(-150,560,90),hl='open',hr_='open',eo=(1.15,1.15),hat=0,hy=-10.,feet=1.)),(.60,.22,dict(dy=26.)),(.82,.2,dict(dy=0.)),(1.12,0,dict(hat=1)),(1.3,.3,dict(L=(64,560,170),R=(20,556,190),hl='grip',hr_='grip')),(h+.1,.2,dict(eo=(.45,.45))))
        hx=HX+78*(1-ease((t-.55)/.30))
        def me(I):
            K_=draw(I,S)
            if .55<=t<1.12: u=(t-.55); y0=-(914+SEIZA['dy']); up=min(1,u/.27); yh=y0+(-1300-y0)*(1-(1-up)**2) if u<.27 else -1300+(1300-914)*((u-.27)/.30)**2; hat(I,(4,yh),6,5+24*math.sin(min(1,u/.57)*math.pi),0)
        im=person(im,lay(t,at(RX,RY,RS_,C.ragab,ragab_(t,sleep=t<.25,turn=.25 if t>=.25 else 0.)),amp=.55),(RX,RY),SUN['home'],wall=50,clip=1-m)
        im=person(im,lay(t,at(hx,WY,WS,me),amp=.55),(hx,WY),SUN['home'],wall=50,clip=1-m)
        q=ease((t-hs)/.18); dx=float(np.interp(t*30,range(len(CARX)),CARX)); P=talk(F_(smile=.35+.4*q,turn=-.95+.6*q,px=-.7+.3*q,hr=-3*(1-q)),t,T); a,b=driver(t,P,'home','5' if t>h+L('h',3)*.3 else 'rest' if q>.6 else None,math.sin(t*13),dx=dx,hold=q<=.6)
        v=abs(float(np.interp(t*30+.5,range(len(CARX)),CARX))-float(np.interp(t*30-.5,range(len(CARX)),CARX)))*.5; a,b=light(a,-55),light(b,-55)
        if v>3: a,b=(cv2.blur(z,(int(v)|1,1)) for z in(a,b))
        im=over(over(im,a),b)
        return im
    return dict(d=d,f=f,say=T,sfx=[(0,'carin',.9),(.55,'taiko2',.5),(.86,'brake',.6),(.95,'creak',.5),(1.12,'pat',.5),(1.3,'horn',.35)],amb='street',fps=30)
@shot
def s23_314():
    d=.45+L('s',15)+1.0; T=[(.45,'s',15)]; x,y,s,_=pj('close',(-.2,-.95,PV)); bg=plate('close'); y2=y+352*s
    def f(t): S=talk(K(t,S_(yaw=-6.,eo=(.5,.5),px=.1),(.45+L('s',15)+.3,0,dict(eo=(.36,.36)))),t,T,1.3); return push(person(bg,lay(t,at(x,y2,s,draw,S)),(x,y2),SUN['am'],sh=False,px=60),1.05)
    return dict(d=d,f=f,say=T,sfx=[],amb='soft')
@shot
def s24_family():
    a=.3; q=ln('h',4)['w']; tw=lambda k:a+next(w[1] for w in q if k in w[0]); t1,t2,t3=tw('خالتي'),tw('التلاجة'),tw('فرح'); d=a+L('h',4)+1.1; T=[(a,'h',4)]
    def f(t):
        im=homef(126); m=homem(126); S=S_(yaw=-10.,hy=-24.,eo=(.45,.45),px=.6); back=[at(HX,WY,WS,draw,S)]
        pop=lambda t0:(1-over_((t-t0)/.3)) if t>=t0 else 9
        if t>=t1: back.append(at(1620+430*max(0,pop(t1)),WY+4,WS*.98,C.aunt,F_(wave=.5*math.sin(t*9),smile=.6,mouth='A' if t<t1+.8 else 'X',jaw=.8,turn=-.2)))
        if t>=t3: back.append(at(1800+240*max(0,pop(t3)),WY+10-16*abs(math.sin(t*9)),WS*1.06,C.kid,F_(up=1.,mouth='A',jaw=.8,smile=.6,turn=-.2,hr=5*math.sin(t*8))))
        im=person(im,lay(t,*back,amp=.55),(HX,WY),SUN['home'],wall=50,clip=1-m)
        if t>=t2: I=Ink(W,H,int(t*7)%3,1.); u=min(1,(t-t2)/.28); th=np.linspace(-2.4,-2.4+6.6*u,max(4,int(26*u))); I.stroke([(1155+232*math.cos(g),592+112*math.sin(g)) for g in th],13,RED,a=.3,b=.5); im=over(im,I.a) if t<t3+.6 else im
        if t>=t3:
            I=Ink(W,H,0,.4); r=np.random.default_rng(8)
            for k in range(70):
                g=t-t3-r.uniform(0,.12); X=1560+r.normal(0,1)*260*out(g/.7); Y=400-r.uniform(80,330)*out(g/.45)+230*max(0,g)**1.6; w=8*r.uniform(.6,1.3)
                if g>0: I.push(X,Y,g*400*r.uniform(-1,1)); I.fill([(-w,-w*.45*math.cos(g*9+k),'c'),(w,-w*.45*math.cos(g*9+k),'c'),(w,w*.45*math.cos(g*9+k),'c'),(-w,w*.45*math.cos(g*9+k),'c')],(RED,PAPER,INK)[k%3],0,smooth=False); I.pop()
            im=over(im,I.a)
        P=talk(F_(smile=.7,turn=-.3 if t<t1 else .3,px=-.3 if t<t1 else .4),t,T); b,c=driver(t,P,'home','open',math.sin(t*7)); return over(over(im,light(b,-55)),light(c,-55))
    return dict(d=d,f=f,say=T,sfx=[(t1,'pop',.6),(t2,'swish',.4),(t2+.2,'knock',.5),(t3,'zagh',.5),(t3,'pop',.5)],amb='street')
@shot
def s25_inspect():
    d=4.4; x,y,s,_=pj('nose',(-3.62,-3.9,0))
    def lid(t): return 'nose_b' if t<1.5 else 'nose_a' if t<2.6 else 'nose_b' if t<2.72 else 'nose_c'
    def f(t):
        u=min(1,t/1.5); X=x-34-760*(1-u); im=nmark(nosep(lid(t),t,eyes_=True)); S=walkpose(-(X/s)/(350/math.pi),-68.,.1) if u<1 else K(t,S_(yaw=-62.,hy=-58.,px=.4,eo=(.6,.6),L=(120,470,40),R=(-120,470,40),hl='relax',hr_='relax'),(1.7,.5,dict(bow=20.,py=.4,eo=(.5,.5))),(2.5,.5,dict(L=(110,618,306),R=(-120,520,280),lp=(1,-.6,-.2),hl='point',px=.7)))
        im=through(im,t,F_(eo=(1.,1.) if t<2.55 else (1.25,1.25),px=-.7,turn=-.3,mouth='X',smile=.3 if t<2.55 else 0.,hr=-2),74*ease((t-2.75)/.35)); X-=6*ease((t-2.4)/.6); return cloud(person(im,lay(t,at(X,y-26,s,draw,S)),(X,y-26),SUN['home'],k=.15,px=36),ease((t-3.15)/.9),1)
    return dict(d=d,f=f,say=[],sfx=[(.05+i*.31,'step',.55) for i in range(5)]+[(1.5,'servo',.4),(2.6,'servo',.35)],amb='soft')
SC=((1000,560),(1090,526),(1180,504),(1290,470))
SHADE=np.array([.80,.72,.66],np.float32)                                             # what a passing cloud leaves of the morning sun
def cloud(im,u,edge=None):
    """a cloud passes: the street loses its sun from right to left"""
    if u<=0: return im
    if edge is None: k=np.full((1,W,1),u,np.float32)
    else: k=np.clip((np.arange(W)[None,:,None]-(W+500)*(1-u)+500)/500.,0,1).astype(np.float32)
    f=im.astype(np.float32); return np.clip(f*(1-k*(1-SHADE)),0,255).astype(np.uint8)
def nmark(im,al=1.):
    """the same hairlines, seen from the front of the car"""
    if al<=0: return im
    if 'nm' not in _h:
        m=np.zeros((H,W),np.float32); r=np.random.default_rng(3)
        for i in range(6): o=r.uniform(-5,5); a,b=r.uniform(0,.25),r.uniform(.7,1.); q=np.array([(1256+82*z,597-24*z+4*math.sin(z*3)+o) for z in np.linspace(a,b,12)]); m=np.maximum(m,hair(q,float(r.uniform(.5,.95)),.8))
        _h['nm']=cv2.GaussianBlur(m,(0,0),.6)[...,None]
    return np.clip(im.astype(np.float32)+_h['nm']*al*np.array([140,155,160],np.float32),0,255).astype(np.uint8)
def reach(I,tip,ang,s,who='sami',kind='point'):
    """an arm that comes in from outside the picture; tip = where the finger touches"""
    with I.push(tip[0],tip[1],ang,s):
        fl=-1 if 90<(ang%360)<270 else 1; w=-92; hand(I,kind,(w,8*fl),0,1.,fl)
        if who=='sami':
            I.part('rf').fill([(w-168,-33),(w-90,-34),(w+2,-25),(w+6,0),(w+2,25),(w-90,35),(w-168,33)],PAPER,8)
            for y,a,b in((-18,-150,-14),(-6,-140,-20),(6,-150,-10),(18,-146,-18)): I.stroke([(w+a,y),(w+(a+b)/2,y*.97),(w+b,y*.85)],5.5,a=.3,b=.3)
            I.part('rs').fill([(w-150,-58),(w-138,-6),(w-146,66*1.),(w-300,86),(w-620,96),(w-900,96),(w-900,-84),(w-620,-80),(w-300,-66)],PAPER,9)
            for x,y0,y1,q in((-190,62,16,15),(-240,74,24,17),(-300,80,30,15),(-215,-50,-20,10),(-330,-62,-24,12),(-400,84,40,13)): I.stroke([(w+x,y0*fl),(w+x-14,(y0+y1)/2*fl),(w+x-34,y1*fl)],q,a=.1,b=.15,peak=.35)
        else:
            I.part('kf').lines([([(w-130,8*fl),(w-70,4*fl),(w+2,0)],30)],C.SKIN,7); I.part('ks').fill([(w-86,-30),(w-80,2),(w-88,34),(w-190,40),(w-196,-34)],PAPER,8); [I.stroke([(w+x,-29),(w+x+4,2),(w+x-2,33)],10,INK,a=1,b=1) for x in(-112,-146)]
def bon(c=None):
    """the bonnet with the edge of the sun lying across it at c: None = all in shade"""
    if 'bon' not in _h:
        a,b=plate('bon_0000').astype(np.float32),plate('bon_0001').astype(np.float32); g=cv2.imread(RAWP+'bon_0002.jpg')[...,1]; g=cv2.GaussianBlur(cv2.medianBlur(g,9).astype(np.float32),(0,0),3.)
        q=np.zeros((H,W),np.uint8); q[255:425,1385:1480]=255; q=cv2.erode(q,np.ones((9,9))); b2=cv2.inpaint(np.clip(b,0,255).astype(np.uint8),q,9,cv2.INPAINT_TELEA).astype(np.float32); f=cv2.GaussianBlur(q.astype(np.float32)/255,(0,0),6)[...,None]; b=b*(1-f)+b2*f; _h['bon']=(a,b,g)          # a lamp's glint in the paint, exactly where nobody should see a second scratch
    a,b,g=_h['bon']; return (a,g,None) if c is None else (a+(b-a)*np.clip((g-c)/5+.5,0,1)[...,None],g,np.clip((g-c)/5+.5,0,1))
def hair(q,v,w):
    """one hairline, drawn four times too large and reduced: no steps in it"""
    x0,y0=np.floor(q.min(0)-6).astype(int); x1,y1=np.ceil(q.max(0)+6).astype(int); l=np.zeros(((y1-y0)*4,(x1-x0)*4),np.float32); cv2.polylines(l,[np.round((q-(x0,y0))*64).astype(np.int32)],False,v,max(1,round(4*w)),cv2.LINE_AA,4); o=np.zeros((H,W),np.float32); o[y0:y1,x0:x1]=cv2.resize(l,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA); return o
def scratch():
    """what a rope does: a band of fine pale hairlines in the clear skin"""
    if 'mk' not in _h:
        m=np.zeros((H,W),np.float32); r=np.random.default_rng(3); P=spline([tuple(p) for p in SC],False,4)
        for i in range(9): o=r.normal(0,5.); a,b=sorted(r.uniform(0,1,2)); a,b=(a*.4,.6+b*.4) if r.random()<.6 else (a,b); q=P[int(a*len(P)):max(int(a*len(P))+4,int(b*len(P)))]+np.array([0,o])+r.normal(0,.4,(1,2)); m=np.maximum(m,hair(q,float(r.uniform(.45,1.)),1.))
        _h['mk']=cv2.GaussianBlur(m,(0,0),.7)+cv2.GaussianBlur(m,(0,0),5)*.08
    return _h['mk']
@shot
def s26_mark():
    a=1.15; c=a+L('w',1)+.55; g=c+1.7; sw=1.9; e=g+sw+.55; d=e+L('w',2)+.75; x,y,s,_=pj('close',(-.2,-.95,PV)); y2=y+352*s; bg=plate('close')
    def f(t):
        if c<=t<g: q=t-c; S=K(q,S_(yaw=-10.,hy=-14.,eo=(.55,.55),px=.4,py=.7,ht=10.),(.35,.22,dict(px=.75,py=.95,hy=-34.)),(1.0,.0,dict(eo=(.8,.8))),(1.35,.2,dict(eo=(.45,.45)))); return cloud(push(person(bg,lay(t,at(x,y2,s,draw,S)),(x,y2),SUN['am'],sh=False,px=60),1.05),1.)
        sun=t>=g; cc=214-126*ease((t-g)/sw)**.9 if sun else None; im,G,lit=bon(cc); q_=.62 if not sun else .62+.38*lit
        if not sun: k=np.ones((H,W),np.float32)
        else:                                                                             # when did the light get here? the mark is gone a second and a bit later
            if 'tc' not in _h: z=np.linspace(0,sw,120); c_=np.array([214-126*ease(v/sw)**.9 for v in z]); _h['tc']=np.interp(-G.astype(np.float32),-c_,z).astype(np.float32)
            v=np.clip((t-g-_h['tc']-.12)/1.15,0,1); k=1-v*v*(3-2*v)
        im=np.clip(im+(scratch()*k*q_)[...,None]*np.array([112,126,132],np.float32),0,255).astype(np.uint8); I=Ink(W,H,int(t*7)%3,1.); tip=(1008,572)
        u=ease((t-.05)/.5)*(1-ease((t-g-.25)/.6)); 
        if u>.01: reach(I,(tip[0]-900*(1-u),tip[1]+640*(1-u)+(3*math.sin(t*5) if u==1 else 0)),-36,2.1)
        h=over_((t-a+.40)/.35) if t<c else 1-ease((t-g-.2)/.5) if t<e-.4 else over_((t-e+.40)/.32)*(1-ease((t-d+.36)/.3))
        if h>0:
            P=talk(F_(free=1,turn=-.5,px=-.85,py=-.5,eo=(1.1,1.1),smile=.5 if t<c else 0.,hr=-5),t,[(a,'w',1),(e,'w',2)]); 
            if t>=e-.4: P.update(eo=(1.35,1.35),px=-.7+1.2*((t*2.2)%1>.5),es=1.15)
            with I.push(1610,1450+560*(1-h),0,1.72): C.kid(I,P)
            if t<g+.9: reach(I,(1240,640+560*(1-h)),230,1.72,'kid')
            else: reach(I,(1216+12*math.sin(t*15),656+560*(1-h)),224+4*math.sin(t*15),1.72,'kid','open')
        z=t-(e-.62)                                                                       # one ink spark where it was
        if 0<z<.62:
            J=Ink(W,H,int(t*7)%3,.5); rr=74*math.sin(min(1,z/.5)*math.pi)**.7
            if rr>4:
                for X_,Y_,k_ in((1218,492,1.),(1296,440,.45)):
                    with J.push(X_,Y_,14*z): J.fill([c for a_ in range(4) for c in((rr*k_*math.cos(a_*math.pi/2),rr*k_*math.sin(a_*math.pi/2),'c'),(rr*k_*.16*math.cos(a_*math.pi/2+.785),rr*k_*.16*math.sin(a_*math.pi/2+.785),'c'))],PAPER,5,smooth=False)
                im=over(im,J.a)
        o=light(I.a,-55,px=50).astype(np.float32); dim=np.array([.80,.72,.66]) if not sun else np.array([.80,.72,.66])+(1-np.array([.80,.72,.66]))*ease((t-g-.9)/.8); o[...,:3]*=dim; return over(im,np.clip(o,0,255).astype(np.uint8))
    return dict(d=d,f=f,say=[(a,'w',1,'kid'),(e,'w',2,'kid')],sfx=[(.45,'tik',.25),(a-.3,'pop',.35),(g+.1,'glow',.6),(e-.4,'pop',.35)],amb='soft',fps=30,mus=(g,'warm2'),cuts=(c,g))
AR=[((1290,688),(1180,677),(1060,661),(1088,628),(1160,592),(1262,557)),((1398,692),(1424,655),(1500,622),(1600,592),(1665,581),(1780,597),(1925,605))]
SKN=((1060,661),(1088,628),(1160,592),(1262,557),(1640,561),(1665,578),(1925,602),(1925,662),(1660,690),(1600,664),(1545,690),(1500,712),(1398,700),(1424,650),(1380,622),(1296,612),(1290,688))
def armour(im,t,t0):
    """the armour goes on: one brush line runs round the metal, then light crosses it once"""
    q=t-t0
    if q<0 or q>1.9: return im
    if 'skn' not in _pl: m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array(SKN,np.int32)],255,cv2.LINE_AA); _pl['skn']=cv2.GaussianBlur(m,(0,0),2.).astype(np.float32)/255
    x=np.arange(W)[None,:]+np.arange(H)[:,None]*.55; c=1250+1500*(q-.45)/1.1; g=np.exp(-((x-c)/95.)**2)*_pl['skn']*(q>.45); f=im.astype(np.float32); f+=g[...,None]*np.array([120,150,160],np.float32)*.85; im=np.clip(f,0,255).astype(np.uint8); I=Ink(W,H,int(t*7)%3,.5); al=1-ease((q-1.25)/.6)
    for i,P in enumerate(AR):
        Q=spline(P,False,4); n=int(len(Q)*ease((q-.10*i)/.42))
        if n>6 and al>.02: I.part('ar%d'%i).stroke([tuple(z) for z in Q[:n:max(1,n//14)]]+[tuple(Q[n-1])],9,PAPER,a=.35,b=.25,peak=.5)
    return over(im,I.a,al=al) if al>.02 else im
@shot
def s27_armor():
    a=.45; b=a+L('s',16)+.5; d=b+L('s',17)+1.7; T=[(a,'s',16),(b,'s',17)]; x,y,s,_=pj('nose',(-3.62,-3.9,0)); e=b+L('s',17); 
    def f(t):
        n='nose_a' if t<e+.35 else 'nose_b' if t<e+.45 else 'nose_c' if t<e+.95 else 'nose_b' if t<e+1.05 else 'nose_a'; S=K(t,S_(yaw=-52.,hy=-46.,px=.3,py=.2,eo=(.6,.6),L=(120,540,250),hl='flat',lp=(1,-.6,-.2),R=(-60,556,150),hr_='grip'),(a+L('s',16)*.55,.3,dict(hy=-10.,px=0.,py=0.)),(b-.1,.35,dict(hy=-50.,px=.5)),(b+L('s',17)*.42,.3,dict(hy=2.,px=0.)),(e+.3,.3,dict(hy=-48.,px=.6)))
        up=74-30*ease((t-1.2)/.8)+30*ease((t-a-L('s',16))/.3)-74*ease((t-e-.5)/.4); im=through(nosep(n,t,eyes_=True),t,F_(eo=(1.2,1.2) if not 2.3<t<2.42 else (0,0),px=-.8,turn=-.3),up); im=armour(im,t,b+.10); return person(im,lay(t,at(x-34,y-26,s,draw,talk(S,t,T))),(x-34,y-26),SUN['home'],k=.15,px=36)
    return dict(d=d,f=f,say=T,sfx=[(b+.10,'swish',.45),(b+.55,'glow',.35),(e+.35,'servo',.4),(e+.95,'servo',.4)],amb='soft')
@shot
def s28_five():
    a=.3; b=a+L('h',5)+.35; z=b+L('s',18)+.12; d=z+1.5; T=[(b,'s',18)]; HT=[(a,'h',5)]; x0=372
    def f(t):
        q=min(t,z); im=homef(126); m=homem(126); 
        w0=0.; X=x0-104*max(0,w0-q)+max(0,q-b-.2)*95*(q>b+.2); wy=WY+30+44*ease((w0-q)/max(.1,w0)); S=S_(yaw=-30.,hy=-30.,px=.4) if w0<=q<b-.1 else dict(walkpose(-(X/WS)/(350/math.pi),-70.,0.)); 
        g5=b+ln('s',18)['w'][2][1]-.12                                                       # the open palm goes up on the word itself
        if q>=b-.1: S.update(hy=-24.)
        if q>=g5: u=over_((q-g5)/.22); S.update(R=mixv((-90,600,190),(-60,808,272),min(1,u)),rp=(-.6,-.8,0),hr_='5',angR=-86.)
        S=talk(S,q,T) if t<z else S; im=person(im,lay(q,at(X,wy,WS*(1.04+.10*(wy-WY-30)/44),draw,S),amp=.55),(X,wy),SUN['home'],wall=62,clip=1-m)
        P=talk(F_(smile=.5,turn=-.5,px=-.5,eo=(1.,1.)),q,HT)
        if t>z: P=F_(turn=-.6,px=-.8,eo=(1.25,1.25),mouth='K',jaw=.4)
        c,e=driver(q,P,'home','open' if t<b else 'rest',math.sin(q*9)); im=over(over(im,light(c,-55)),light(e,-55)); return word(im,'خمس دقايق!',300,206,118,INK,1.,0,rot=5,scale=1+.3*math.exp(-(t-g5)*20)) if t>=g5+.04 else im
    return dict(d=d,f=f,say=[(a,'h',5)]+T,sfx=[(b+.2+i*.3,'step',.45) for i in range(int((L('s',18)-.2)/.3))]+[(z,'stop',.8)],amb='cut',z=z)
@shot
def s29_us():
    r0=3.45; a=r0+.35; r1=a+L('r',5)+.55; d=r1+1.35; x,y,s,_=pj('close',(-.2,-.95,PV)); y2=y+352*s; bg=plate('close'); b2=push(plate('two'),1.9,1246,470)
    def f(t):
        if r0<=t<r1:
            P=talk(K(t-r0,F_(turn=-.35,px=-.45,steam=t,fill=.7,eo=(.75,.75),glass_y=40.),(.35+L('r',5),.3,dict(glass_y=-60.,bh=-.3))),t,[(a,'r',5)]); P['hr']=P.get('hr',0)+4*math.sin(max(0,min(1,(t-a)/.7))*math.pi); return person(b2,lay(t,at(1130,1560,1.75,C.ragab,P)),(1130,1560),SUN['am2'],sh=False,px=50)
        S=K(t,S_(yaw=-64.,hy=-66.,eo=(.6,.6),px=.2),(.45,1.7,dict(hy=0.,yaw=-22.)),(2.35,.10,dict(eo=(1.18,1.18),px=0.)),(3.1,.25,dict(eo=(.8,.8),py=.0)),(r0,0,dict(eo=(.7,.7))),(r1+.35,.35,dict(eo=(0.,0.),ht=17.))); return push(person(bg,lay(t,at(x,y2,s,draw,S)),(x,y2),SUN['am'],sh=False,px=60),1.05)
    return dict(d=d,f=f,say=[(a,'r',5)],sfx=[(r0+.02,'spoon',.25)],amb='soft',cuts=(r0,r1))
@shot
def s30_scroll():
    d=6.4; A=[(.7,'المادة الأولى',205,92,RED,.7),(1.5,'الخمس دقايق مش وقت.',395,146,INK,1.1),(2.9,'طبطبة.',610,210,INK,.6)]
    def f(t):
        u=out(t/.5); im=np.empty((H,W,3),np.uint8); im[:]=(34,28,26); w=int(1500*u); x0=960-w//2; p=paper(0); im[60:H-60,x0:x0+w]=p[60:H-60,x0:x0+w]; I=Ink(W,H,0,.6)
        for sx in(-1,1): X=960+sx*w/2; I.fill([(X-26,30,'c'),(X+26,30,'c'),(X+26,H-30,'c'),(X-26,H-30,'c')],RED,8,smooth=False); [I.fill([(X-15,y,'c'),(X+15,y,'c'),(X+15,y+30,'c'),(X-15,y+30,'c')],INK,2,smooth=False) for y in(4,H-34)]
        im=over(im,I.a)
        for t0,s,y,z,c,l in A:
            if t>t0:
                q=(t-t0)/l; b=word(im,s,960,y,z,c,1.,0); wd=eng.txt(s,RUQ,z).shape[1]; e=960+wd/2-(wd+160)*q; k=np.clip((np.arange(W)-e)/70,0,1)[None,:,None]; im=(im*(1-k)+b*k).astype(np.uint8)
        if t>4.1:                                                                               # his seal: the maker's name, once, like a stamp
            q=t-4.1; z=1+.5*math.exp(-q*26); lg=tklogo(int(270*z)); h,w_=lg.shape[:2]; im=over(im,lg,int(960-w_/2),int(885-h/2),al=min(1,q/.05))
        return im
    return dict(d=d,f=f,say=[],sfx=[(0,'paper',.5),(.7,'brush',.35),(1.5,'brush',.4),(2.2,'brush',.35),(2.9,'brush',.45),(4.1,'stamp',.8)],amb=None,mus=(.3,'end'))
def tklogo(w):
    from PIL import Image
    a=np.asarray(Image.open('/home/user/tools/takai-work-v6/brand/logo.png').convert('RGBA')); h=int(a.shape[0]*w/a.shape[1]); a=cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32); k=a[...,3:]/255; return np.dstack([np.array([26,22,20],np.float32)*k if False else np.array(INK,np.float32)*k,a[...,3:]]).astype(np.uint8)
@shot
def s31_eve():
    a=1.1; d=a+L('h',6)+1.5; T=[(a,'h',6)]; x,y,s,_=pj('eve',(-.2,-.95,PV)); bg=plate('eve')
    def f(t):
        P=talk(F_(eo=(.6,.6),turn=0.),t,T); e=a+L('h',6)
        if t>a+L('h',6)*.55: P.update(eo=(.5,.5),brow=(-.6,-.6))
        if t>e+.2: P['eo']=(0,0)
        I=Ink(W,H,int(t*7)%3,.8)
        with I.push(x,y,0,s): C.hamada_sit(I,P)
        with I.push(x-300,y+10,0,s*1.05): C.cat_sit(I,F_(tail=.2*math.sin(t*2),px=.5 if t>e else 0.,eo=(.8,.8)))
        
        with I.push(*pj('eve',(.95,-.95,PV))[:2],0,s): C.ragab(I,ragab_(t))
        o=I.a.astype(np.float32); o[...,:3]*=np.array([.58,.62,.72]); c=np.zeros((H,W),np.float32)
        for cx,w_ in((x,235*s),(x-292,92*s)): cv2.ellipse(c,(int(cx+10),int(y+6)),(int(w_),int(max(8,w_*.13))),0,0,360,1,-1,cv2.LINE_AA)
        c=cv2.GaussianBlur(c,(0,0),11); g=np.clip(bg.astype(np.float32)*(1-.62*c[...,None]),0,255).astype(np.uint8); return over(g,np.clip(o,0,255).astype(np.uint8))
    return dict(d=d,f=f,say=T,sfx=[],amb='night')
# ---------------------------------------------------------------- the whole film
SEL=[f() for f in SHOTS]; ST=np.cumsum([0]+[round(s['d']*30)/30 for s in SEL]); DUR=float(ST[-1])
idx=lambda n:next(i for i in range(len(SHOTS)) if SHOTS[i].__name__.startswith(n))
def name(i): return SHOTS[i].__name__
SPL={'السواق':'السوّاق','عليا؟':'عليّا؟','بالمرة!':'بالمرّة!','و… في':'وفي','و… دقيقة':'ودقيقة'}
def spell(x):
    for a,b in SPL.items(): x=x.replace(a,b)
    return x
SUB=[]
for i,s in enumerate(SEL):
    for q in s['say']: r=ln(q[1],q[2]); SUB.append((ST[i]+q[0],ST[i]+q[0]+r['b']-r['a'],spell(r['text'])))
SUB.sort()
_last={}
def frame(t,cap=True):
    i=min(len(SEL)-1,int(np.searchsorted(ST,t+1e-6,'right')-1)); s=SEL[i]; u=t-ST[i]; f=s.get('fps',15); q=math.floor(u*f+1e-4)/f; k=(i,round(q*30))
    if _last.get('k')!=k: _last['k']=k; _last['im']=s['f'](q)
    im=_last['im']
    if cap and not CLEAN: im=caption(im,t)
    return im
_cp={}
def inked(im,x,cx,cy,sz,col=(236,242,244)):
    """caption lettering: bare paper with an ink line round it, so it reads on a white robe and on a black door"""
    k=(x,int(sz))
    if k not in _cp: a=np.pad(eng.txt(x,ARB,int(sz)),24); o=cv2.GaussianBlur(cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),(0,0),1.); _cp[k]=(a[...,None].astype(np.float32),np.clip(o,0,1)[...,None])
    a,o=_cp[k]; h,w=a.shape[:2]; x0,y0=int(cx-w/2),int(cy-h/2); e=min(h,H-y0); a,o,h=a[:e],o[:e],e; im=im.copy(); r=im[y0:y0+h,x0:x0+w].astype(np.float32); r=r*(1-o)+np.array(INK,np.float32)*o; im[y0:y0+h,x0:x0+w]=np.clip(r*(1-a)+np.array(col,np.float32)*a,0,255).astype(np.uint8); return im
CAPX={}                                                                                     # caption start -> where it stands, when it is not the middle of the frame
PHV=set()                                                                                   # said by a voice on the telephone: lettered in yellow, the way subtitles mark someone we do not see
CAPS=[]                                                                                     # what is burned in: a line is shown a breath at a time, so no caption tells the joke first
for i,s in enumerate(SEL):
    for q in s['say']:
        r=ln(q[1],q[2]); t0=ST[i]+q[0]; e=t0+r['b']-r['a']; G=[[]]
        tw=r['text'].split(); tw=tw if len(tw)==len(r['w']) else [w[0] for w in r['w']]
        for w,(_,wa,wb) in zip(tw,r['w']):
            G[-1].append((w,wa,wb))
            if w[-1] in '….!؟' or w=='دقيقة،' or w[-1]=='،' and len(tw)>7: G.append([])
        G=[g for g in G if g]; k=0
        while k<len(G):                                                                    # a piece too short to read joins the next one
            nx=G[k+1][0][1] if k+1<len(G) else r['b']-r['a']+.3
            if nx-G[k][0][1]<.49 and len(G)>1:
                if k+1<len(G): G[k]+=G.pop(k+1)
                else: G[k-1]+=G.pop(k); k-=1
            else: k+=1
        end=min([ST[i+1]]+[ST[i]+c for c in s.get('cuts',()) if ST[i]+c>t0+.2])-.045
        for k,g in enumerate(G):
            x=' '.join(w for w,_,_ in g); x='يعني إيه' if x=='يعني إيه…' else spell(x); PHV.add(x) if len(q)>3 and q[3] in('phone','phone2') else None; CAPX.update({round(t0+(0 if k==0 else g[0][1]-.05),3):(1405,.44) if len(q)>3 and q[3]=='phone2' else (440,.40)}) if name(i).startswith('s12') else None; CAPS.append((t0+(0 if k==0 else g[0][1]-.05),t0+G[k+1][0][1]-.05 if k+1<len(G) else min(end,max(e+.3,t0+(0 if k==0 else g[0][1])+(1.5 if len(x.split())<3 else 0))),x))      # the last word stays a beat, and never crosses a cut
CAPS.sort()
def capat(t):
    for j,(a,b,x) in enumerate(CAPS):
        if a-.02<=t<min(b,CAPS[j+1][0]-.02 if j+1<len(CAPS) else 1e9): _last['cx']=CAPX.get(round(a,3),(960,.84)); return x
def caption(im,t):
    x=capat(t); cx,cw=_last.get('cx',(960,.84)); return inked(im,x,cx,996,eng.fit(x,ARB,62,W*cw),(112,214,250) if x in PHV else (236,242,244)) if x else im
if __name__=='__main__':
    m=sys.argv[1]; SC_='/tmp/claude-0/s/984406924327/scratchpad/'
    if m=='dur': print(round(DUR,2))
    elif m=='list': [print(name(i),round(ST[i],4),round(ST[i+1]-ST[i],4)) for i in range(len(SEL))]; print(DUR)
    elif m=='still': [cv2.imwrite(f'{SC_}p_{int(float(t)*100):05d}.jpg',frame(float(t))) for t in sys.argv[2].split(',')]
    elif m=='shot':
        for a in sys.argv[2:]:
            n,us=a.split(':'); i=next(i for i in range(len(SEL)) if n in name(i)); R=[]
            for u in us.split(','): R.append(cv2.resize(frame(ST[i]+min(SEL[i]['d']-.034,float(u)*SEL[i]['d'])),(960,540),interpolation=cv2.INTER_AREA))
            c=min(2,len(R)); R+= [np.zeros_like(R[0])]*(-len(R)%c); cv2.imwrite(f'{SC_}sh_{n}.jpg',np.vstack([np.hstack(R[k:k+c]) for k in range(0,len(R),c)]),[1,88])
    elif m=='caps': [print('%.2f %.2f %s'%c) for c in CAPS]
    elif m=='capsj': print(json.dumps(dict(caps=CAPS,st={name(i)[:3]:float(ST[i]) for i in range(len(SEL))},dur=float(DUR),n0=.30+L('c',2)*.5),ensure_ascii=False))
    elif m=='burn':                                                                     # lays the captions on a finished caption-free film: burn IN.mp4 OUT.mp4
        import subprocess; F=['-f','rawvideo','-pix_fmt','bgr24']; r=subprocess.Popen(['ffmpeg','-v','error','-i',sys.argv[2],*F,'-'],stdout=subprocess.PIPE); p=subprocess.Popen(['ffmpeg','-v','error','-y',*F,'-s',f'{W}x{H}','-r','30','-i','-','-i',sys.argv[2],'-map','0:v','-map','1:a','-c:a','copy']+sys.argv[4:]+[sys.argv[3]],stdin=subprocess.PIPE); i=0
        while len(q:=r.stdout.read(W*H*3))==W*H*3:
            x=capat(i/30); p.stdin.write(caption(np.frombuffer(q,np.uint8).reshape(H,W,3),i/30).tobytes() if x else q); i+=1
        p.stdin.close(); print(i,'frames'); sys.exit(p.wait())
    elif m=='pic':
        import subprocess; a,b=round(float(sys.argv[2])*30),round(float(sys.argv[3])*30); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','13','-pix_fmt','yuv420p',sys.argv[4]],stdin=subprocess.PIPE)
        for i in range(a,min(b,round(DUR*30))): p.stdin.write(frame(i/30).tobytes())
        p.stdin.close(); sys.exit(p.wait())
    elif m in('sound','stems','srt'):
        P=sys.modules['__main__']
        if m=='srt':
            f=lambda t:(lambda k:'%02d:%02d:%02d,%03d'%(k//3600000,k//60000%60,k//1000%60,k%1000))(round(t*1000)); open(sys.argv[2],'w').write('\n'.join(f'{i+1}\n{f(a)} --> {f(min(b+.3,SUB[i+1][0]-.04 if i+1<len(SUB) else b+.3))}\n{x}\n' for i,(a,b,x) in enumerate(SUB))); sys.exit()
        import pilot_snd as Q; x=Q.film(P); eng.clear_voice(x,10.5)
        if m=='sound': x.save(sys.argv[2],-15)
        else:
            import scipy.io.wavfile as wf; d=sys.argv[2]; os.makedirs(d,exist_ok=True); v=x.v; S=(('dialogue',v),('effects',x.b-v),('music',x.m*x.duck[:,None])); g=min(1.,.94/max(np.abs(b).max() for _,b in S)); [wf.write(f'{d}/pilot_{VOICE}_{n}.wav',Q.SR,(b*g*32767).astype(np.int16)) for n,b in S]
