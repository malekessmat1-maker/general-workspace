"""Finishing: rendered frames -> smooth 30 fps shots, captions, brush kanji, each brand's end card. Uses the SupaKoto film engine (../supakoto/src/sk.py)."""
import os, sys, math, numpy as np, cv2
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,'..','supakoto','src'))
import sk
from sk import *
from sfx import Mix,sub,noise,norm,bp,verb,load,SR
OUT='/home/user/supakoto/r4/out/'; JP='/home/user/supakoto/r4/font/package/400Regular/YujiSyuku_400Regular.ttf'; MIN='/home/user/supakoto/r4/font/package/500Medium/ShipporiMinchoB1_500Medium.ttf'
GOLD=np.array([226,176,92],np.float32)/255; sk.XF=.10
FIN=dict(hal=.10,grain_amt=.014,vig=.22)
_dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
class Clip:
    """one rendered shot; in-between frames come from optical flow in both directions"""
    def __init__(s,film,name,t0,dur,step,speed=1.,test=False): s.d=OUT+film+'/'; s.n=name; s.t0=t0; s.N=int(round(dur*30)); s.st=step; s.sp=speed; s.c={}; s.f={}
    def img(s,i):
        i=max(0,min(int(math.ceil(s.N/s.st)*s.st),i))
        if i not in s.c:
            p=f'{s.d}{s.n}_{i:04d}.jpg'; a=cv2.imread(p)
            if a is None:                                # stills before the render is finished: nearest frame there is
                import glob; L=[q for q in glob.glob(f'{s.d}*{s.n}_[0-9]*.jpg')]; a=cv2.imread(min(L,key=lambda q:abs(int(q[-8:-4])-i))) if L else np.zeros((810,1440,3),np.uint8)
            a=cv2.resize(a,(W,H),interpolation=cv2.INTER_LANCZOS4); b=cv2.GaussianBlur(a,(0,0),1.5); a=cv2.addWeighted(a,1.45,b,-.45,0)
            if len(s.c)>3: s.c.pop(min(s.c))
            s.c[i]=a
        return s.c[i]
    def flow(s,i,j):
        if (i,j) not in s.f:
            g=[cv2.cvtColor(cv2.resize(s.img(k),(W//2,H//2)),cv2.COLOR_BGR2GRAY) for k in(i,j)]; s.f={(i,j):tuple(cv2.resize(_dis.calc(a,b,None),(W,H))*2 for a,b in(g,g[::-1]))}
        return s.f[(i,j)]
    def __call__(s,t,u):
        f=max(0,(t-s.t0)*30*s.sp); i=int(f//s.st)*s.st; j=i+s.st
        for q in range(i+1,j):                     # fast moments have every frame rendered
            if os.path.exists(f'{s.d}{s.n}_{q:04d}.jpg'): i,j=(q,j) if q<=f+1e-3 else (i,min(j,q))
        k=(f-i)/(j-i); a=s.img(i)
        if k>.02 and i<s.N:
            b=s.img(j); F,B=s.flow(i,j); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
            wa=cv2.remap(a,xx-F[...,0]*k,yy-F[...,1]*k,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); wb=cv2.remap(b,xx-B[...,0]*(1-k),yy-B[...,1]*(1-k),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); a=cv2.addWeighted(wa,1-k,wb,k,0)
        return a[...,::-1].astype(np.float32)/255
def timeline(film,SH,order=None):
    """SH: name -> (dur, step). Returns the shot list, the start of each shot, the end"""
    t=0; L=[]; T={}
    for n in(order or SH): d,s=SH[n]; T[n]=t; L.append((t,t+d,Clip(film,n,t,d,s),0,1,(1,1),.5,.5,{})); t+=d
    return L,T,t
def shots(film):
    import re
    s=open(f'{HERE}/{film}3d.py').read(); s=s[s.index('SH=dict('):]; s=s[:s.index("if __name__")]
    return {m[1]:(float(m[2]),int(m[3])) for m in re.finditer(r"(\w)=\(([\d.]+),(\d+),",s)}
def jp(x,t,t0,t1,text,cx,top,size,color=GOLD,alpha=1.,glow=.35,vertical=True):
    """a column of brush kanji, written one character at a time"""
    if not t0<=t<t1: return x
    out=smooth((t1-t)/.4)
    for i,c in enumerate(text):
        k=(t-t0-i*.13)/.42
        if k<=0: continue
        a=text_alpha(c,JP,size); X=cx if vertical else cx+(i-(len(text)-1)/2)*size*1.06; Y=top+i*size*1.04 if vertical else top; x=put(x,a,color,cx=X,cy=Y,alpha=smooth(k)*out*alpha,shadow=.5,blur=(1-smooth(k))*7,glow=glow*(1-smooth(k*.5)))
    return x
# ---------------------------------------------------------------- TAKAI's end card
_tl=None;_du=None
def takai_card(t):
    global _tl,_du
    E0=CFG['E0']; x=np.zeros((H,W,3),np.float32); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); s0=smooth((t-E0+.2)/1.1)
    if _tl is None:
        im=Image.open('/home/user/tools/takai-work-v6/brand/logo.png').convert('RGBA'); im=im.resize((620,int(im.height*620/im.width)),Image.LANCZOS); _tl=np.asarray(im,np.float32)/255; r=np.random.default_rng(3); _du=(r.uniform(0,W,80),r.uniform(0,H,80),r.uniform(.6,2.,80),r.uniform(0,6.28,80))
    x+=(np.exp(-(((xx-W/2)/540)**2+((yy-H*.40)/250)**2))*.075*s0)[...,None]*GOLD
    for px,py,r,ph in zip(*_du): cv2.circle(x,(int(px),int((py-(t-E0+.4)*13*r)%H)),int(r),tuple(float(v)*.2*(.5+.5*math.sin(ph+t*1.3))*s0 for v in GOLD),-1,cv2.LINE_AA)
    lt=t-E0
    if lt>0:
        s=1.045-.045*ease_out(lt/1.6); lg=cv2.resize(_tl,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC); b=(1-smooth(lt/.9))*7
        if b>.05: lg=cv2.GaussianBlur(lg,(0,0),b)
        rgb,al=lg[...,:3],lg[...,3]; hh,ww=al.shape; g=(lt-.9)/.9
        if 0<=g<=1: rgb=rgb+(np.exp(-((np.arange(ww)[None]-(g*(ww+300)-150)+np.arange(hh)[:,None]*.5)/40)**2)*.55)[...,None]
        x0,y0=W//2-ww//2,int(H*.335)-hh//2; m=(al*smooth(lt/.8))[...,None]; q=x[y0:y0+hh,x0:x0+ww]; q[:]=q*(1-m)+np.clip(rgb,0,1.2)*m
    x=put(x,text_alpha('和の心、世界を守る。',MIN,34),GOLD,cx=W/2,cy=H*.505,alpha=smooth((lt-.7)/.7),shadow=0); rw=150*ease_out((lt-1.)/.8)
    if rw>1: x=L.rule(x,W/2,H*.560,rw,.8*smooth((lt-1.)/.4))
    x=put(x,text_alpha(CFG['CTA_AR'],AR,66,rtl=True),INK,cx=W/2,cy=H*.635,alpha=smooth((lt-1.3)/.7),shadow=0,blur=(1-smooth((lt-1.3)/.5))*3)
    x=put(x,text_alpha(CFG['CTA_EN'],ENI,35),INK*.88,cx=W/2,cy=H*.705,alpha=smooth((lt-1.8)/.7)*.92,shadow=0)
    return put(x,text_alpha('takaifilms.jp',INTER_M,24,track=.25),GOLD,cx=W/2,cy=H*.785,alpha=smooth((lt-2.2)/.7),shadow=0)
_g=np.clip((np.arange(H,dtype=np.float32)-H*.66)/(H*.30),0,1)[:,None,None]**1.3
def shade(x,t,k=.55):
    """a soft shade under the caption while one is up"""
    a=max([smooth((t-c[0])/.4)*smooth((c[1]-t)/.4) for c in CFG['CAPS']] or [0]); return x*(1-_g*k*a) if a>0 else x
def slide(x,dy): return cv2.warpAffine(x,np.float32([[1,0,0],[0,1,dy]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
def setup(film,brand,CAPS,CTA,end=5.6,over=None,pre=None,gap=.55,dark=.55):
    SHOTS,T,tE=timeline(film,shots(film)); E0=tE+gap
    if brand=='takai': sk.end_card=takai_card
    caps=[(T[k]+a,T[k]+b,ar,en,*(o or ())) for k,a,b,ar,en,*o in CAPS]
    SHOTS[-1]=(SHOTS[-1][0],E0+.1,*SHOTS[-1][2:])
    configure(END=round(E0+end,2),E0=E0,SHOTS=SHOTS,CAPS=caps,CTA_AR=CTA[0],CTA_EN=CTA[1],OVER=over,PRE=lambda x,t:shade(pre(x,t) if pre else x,t,dark),FIN=FIN,CAP_CY=.835); return T,E0,round(E0+end,2)
def bed(m,notes=(73.4,110.,146.8,220.),g=.05,holes=()):
    """a soft held chord made here, so the quiet moments breathe instead of going dead; it drops out in the holes"""
    n=m.n; t=np.arange(n)/SR; x=np.zeros((n,2))
    for i,f in enumerate(notes):
        for c in(0,1): x[:,c]+=np.sin(2*np.pi*(f+(.13+.09*i)*(c*2-1))*t+i)*(.6+.4*np.sin(2*np.pi*(.05+.017*i)*t+i*2+c))/(1+i*.6)
    x+=noise(n/SR,150,1400,21)[:n]*.35; e=np.minimum(1,t/1.5)*np.minimum(1,np.maximum(0,(m.end-t)/2))
    for a,b in holes: e=np.where((t>a)&(t<b),0,e)
    k=np.hanning(int(.12*SR)); e=np.convolve(e,k/k.sum(),'same'); m.b+=x*g*e[:,None]
def go(sound):
    if sys.argv[1]=='sound': sound(sys.argv[2])
    elif sys.argv[1]=='end': print(CFG['END'])
    else: main()
