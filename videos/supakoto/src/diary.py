"""SupaKoto «مذكّرات خدش» / Diary of a Scratch: a scratch keyed into the paint tells its own life story.
Every word is a real pen path (font skeleton) cut into a procedurally lit panel. Then the sun comes up, and
heat closes surface scratches on TAKAI film (supakoto.com FAQ), so the whole diary disappears.
"""
import math, os, sys, numpy as np, cv2
from skimage.morphology import skeletonize
from scipy.ndimage import label
import sk
from sk import *
END,E0=41.0,35.6
SS=1.5                                        # world pixels per screen pixel at zoom 1
PW,PH=1920,1080
# page: (text lines, column (0 = right), row, start time, write seconds, size, english)
PAGES=[
 (['أنا خدش.'],                       0,0, 1.0,1.0,300,"I'm a scratch."),
 (['اتولدت امبارح','في جراج مول.'],    1,0, 3.3,1.9,215,'Born yesterday. In a mall car park.'),
 (['أبويا مفتاح.'],                   2,0, 6.7,1.1,280,'My father was a key.'),
 (['كان عندي أحلام.'],                0,1, 9.4,1.2,250,'I had dreams.'),
 (['أبوّظ يومه.','وأنزّل سعرها.'],     1,1, 12.0,1.8,215,'Ruin his day. Bring her price down.'),
 (['وأعيش معاه','العمر كله.'],         2,1, 15.2,1.7,225,'And stay with him for life.'),
 (['زي أخويا...','على العربية اللي جنبنا.'],0,2, 18.4,2.2,180,'Like my brother. On the car next to us.'),
 (['هو الجو...','دِفي ليه؟'],            1,2, 22.6,1.5,250,'Hang on. Why is it getting warm?'),
 (['لأ لأ لأ'],                       2,2, 25.9,.9,330,'No no no'),
]
SUN0,SUN1=22.0,30.5                           # night turns to morning
OUT0,OUT1=27.0,28.5                           # pull back to the whole panel
HEAL0,HEAL1=27.9,30.6
WWd,WHt=int(3*PW*SS),int(3*PH*SS)
rng=np.random.default_rng(15)

# ---------------------------------------------------------------- words into pen strokes
def trace(mask):
    """skeleton → ordered polylines, right to left"""
    k=skeletonize(mask); lab,n=label(k,np.ones((3,3))); out=[]
    for c in range(1,n+1):
        ys,xs=np.nonzero(lab==c); P=set(zip(xs.tolist(),ys.tolist())); lines=[]
        if len(P)<14:
            cx,cy=xs.mean(),ys.mean(); lines=[[(cx+11,cy-9),(cx-11,cy+9)],[(cx+9,cy+8),(cx-9,cy-7)]]
        def nb(p): return [(p[0]+a,p[1]+b) for a in(-1,0,1) for b in(-1,0,1) if (a or b) and (p[0]+a,p[1]+b) in P]
        while len(P)>=14 or (lines==[] and P):
            ends=[p for p in P if len(nb(p))<=1] or list(P)
            p=max(ends,key=lambda q:q[0]-.25*q[1]); L=[p]; P.discard(p); d=(-1,0)
            while True:
                N=nb(p)
                if not N: break
                q=max(N,key=lambda q:(q[0]-p[0])*d[0]+(q[1]-p[1])*d[1]-.1*math.hypot(q[0]-p[0],q[1]-p[1]))
                for r in N:
                    if len(N)>2 and r!=q and abs(r[0]-q[0])+abs(r[1]-q[1])==1: P.discard(r)
                P.discard(q); m=min(8,len(L)); a=L[-m]; d=(q[0]-a[0],q[1]-a[1]); h=math.hypot(*d) or 1; d=(d[0]/h,d[1]/h); p=q; L.append(p)
            if len(L)>=24 or not lines and len(L)>=8: lines.append(L)
            if not P: break
        out.append((xs.max(),lines))
    out.sort(key=lambda a:-a[0]); return [l for _,ls in out for l in ls]
PEN=os.environ.get('PEN','Marhey.ttf')
def pen(size):
    f=ImageFont.truetype(FONTS+PEN,size)
    try: f.set_variation_by_axes([300])
    except Exception: pass
    return f
def text_mask(s,size):
    f=pen(size); w=int(f.getlength(s,direction='rtl'))+160
    im=Image.new('L',(w,int(size*2.1)),0); ImageDraw.Draw(im).text((w-80,size*1.05),s,font=f,fill=255,anchor='rm',direction='rtl')
    return np.asarray(im)>110
STR=[]                                        # (t0, t1, pts Nx2 world, page)
def build():
    for pi,(lines,col,row,t0,wt,size,_) in enumerate(PAGES):
        S=[]; n=len(lines)
        for li,s in enumerate(lines):
            m=text_mask(s,int(size*SS)); hh,ww=m.shape
            ox=((2-col)+.5)*PW*SS-ww/2; oy=(row+.5)*PH*SS-hh/2+((li-(n-1)/2)*size*1.22-28)*SS
            for L in trace(m):
                p=np.array(L,np.float32); 
                if len(p)>12:
                    p=np.stack([np.convolve(np.pad(p[:,c],5,'edge'),np.ones(11)/11,'valid') for c in(0,1)],1)[::4]
                N=len(p); w=np.cumsum(rng.normal(0,.55,(N,2)),0); w-=np.linspace(0,1,N)[:,None]*w[-1]
                e=p[-1]-p[max(0,N-3)]; e=e/(np.hypot(*e)+1e-3)*rng.uniform(4,16)
                p=np.vstack([p+w,p[-1]+w[-1]+e]); S.append(p+[ox,oy])
        ln=[np.hypot(*np.diff(p,axis=0).T).sum()+26 for p in S]; tot=sum(ln); t=t0
        for p,l in zip(S,ln):
            d=wt*l/tot; STR.append((t,t+d*.92,p,pi)); t+=d
build()
G=np.zeros((WHt,WWd),np.uint8); _done=[0]
def cut(p,a,b):
    """draw polyline p between arclength fractions a and b: a ragged main groove plus two hairline chatter marks"""
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; L=s[-1]
    u=np.linspace(a*L,b*L,max(2,int((b-a)*L/6)))
    q=np.stack([np.interp(u,s,p[:,c]) for c in(0,1)],1); sd=int(p[0,0]*7+p[0,1])%9999
    for k,(off,th,v) in enumerate([((0,0),5,255),((3.6,-2.6),2,170),((-4.2,3.4),1,120),((7.5,2.2),1,80)]):
        r=np.random.default_rng(sd+k); jx=np.interp(u,np.linspace(0,L,max(3,int(L/22))),r.normal(0,.9+k*.8,max(3,int(L/22))))
        z=np.round((q+off+np.stack([jx,-jx],1))*16).astype(np.int32)
        for i in range(len(z)-1):
            if k and math.sin((u[i]+sd)*.045*(k+1))>.55: continue
            press=th if k else max(2,int(round(4.6+1.8*math.sin(u[i]*.021+sd))))
            cv2.line(G,z[i].tolist(),z[i+1].tolist(),v,press,cv2.LINE_AA,4)
_prog={}
def engrave(t):
    for i,(a,b,p,_) in enumerate(STR):
        if t<=a or _prog.get(i,0)>=1: continue
        f=min(1.0,(t-a)/(b-a)); cut(p,_prog.get(i,0),f); _prog[i]=f

# ---------------------------------------------------------------- the panel
def tile(n,s,seed):
    r=np.random.default_rng(seed); f=np.fft.rfft2(r.normal(0,1,(n,n))); k=np.hypot(np.fft.fftfreq(n)[:,None],np.fft.rfftfreq(n)[None])
    x=np.fft.irfft2(f*np.exp(-(k*s)**2*2),(n,n)); return (x/x.std()).astype(np.float32)
PEEL=tile(2048,26,1); FL=np.abs(tile(2048,.75,2)); FL=np.clip(FL-1.9,0,2)**1.5; HN=(tile(2048,40,3)*.6+tile(2048,9,4)*.4); HN=(HN-HN.min())/(HN.max()-HN.min())
gx=cv2.Sobel(PEEL,cv2.CV_32F,1,0); gy=cv2.Sobel(PEEL,cv2.CV_32F,0,1)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def samp(T,x0,y0,k):                          # wrap-sample a tile in world space (k world px per screen px)
    n=T.shape[0]; return cv2.remap(T,((xx*k+x0)%(n-1)),((yy*k+y0)%(n-1)),cv2.INTER_LINEAR)
def cam(t):
    pts=[(1.0+.0,0)]
    cx=(2.5)*PW; cy=.5*PH
    for i,(l,c,r,t0,wt,*_) in enumerate(PAGES):
        nx,ny=(2-c+.5)*PW,(r+.5)*PH
        if i: u=smooth((t-(t0-.75))/.70); cx=cx+(nx-cx)*u; cy=cy+(ny-cy)*u
    z=1.0+.035*math.sin(t*.5); o=smooth((t-OUT0)/(OUT1-OUT0))
    z=math.exp(math.log(z)*(1-o)+math.log(1/3.0)*o); cx=cx+(1.5*PW-cx)*o; cy=cy+(1.5*PH-cy)*o
    a=smooth((t-31.2)/3.8); z*=1+.10*a
    cx+=7*math.sin(t*.9)*(1-o); cy+=5*math.sin(t*1.3+1)*(1-o); return cx,cy,z
def bar(d,w): return np.exp(-(d/w)**2)
def paint(t,u):
    engrave(t); cx,cy,z=cam(t); k=1/z; x0,y0=cx-W/2*k,cy-H/2*k; sun=smooth((t-SUN0)/(SUN1-SUN0))
    q=max(1.0,min(k,1.6)); nx=samp(gx,x0*q/k*1.0,y0*q/k,q); ny=samp(gy,x0*q/k,y0*q/k,q)
    # reflected position on the car-park ceiling: moves with the camera, ripples with the orange peel
    X=(xx-W/2)/W; Y=(yy-H/2)/H; rx=X+nx*.003-x0/5200; ry=Y+ny*.003-y0/4200+.10*X*X
    tube=np.zeros_like(X)
    for i in range(-2,3):
        d=(ry+.42*rx-i*.62+.18); tube+=bar(d,.020)*.95+bar(d,.11)*.16
    fl=1-.5*(math.sin(t*61)>.93 and t<21)      # a tired fluorescent tube
    cool=np.array([.62,.80,1.0],np.float32)
    base=np.array([.170,.0085,.018],np.float32); lit=np.array([.74,.028,.050],np.float32)
    lx=1.25-1.55*sun; dsun=np.hypot((X-lx+.55)*.75,Y+.62-.25*sun); glow=np.exp(-(dsun/.62)**2)
    diff=(.13+.34*np.exp(-((X*.8)**2+(Y*1.1)**2)*1.7))*(1-sun)
    f=samp(FL,x0*.9,y0*.9,min(k,1.5))
    im=(base*(1-sun)+lit*sun)*(diff+(.20+1.05*glow)*sun)[...,None]
    im+=(tube*(1-sun)*fl*.50)[...,None]*cool
    warm=np.array([1.0,.80,.52],np.float32)
    hot=np.exp(-((np.hypot((X-lx+.62)*.62,(Y+.52-.2*sun)))+nx*.003)**2/.018)
    im+=(hot*1.15*sun)[...,None]*warm+(np.exp(-(((ry+.30*rx)+.12-.25*sun)/.05)**2)*.10*sun)[...,None]*warm
    im+=(f*(.05+tube*.35*(1-sun)+glow*.55*sun))[...,None]*(cool*(1-sun)+warm*sun)*np.array([1,.55,.55],np.float32)
    # the scratches
    M=np.array([[1/(k*SS),0,-x0/k],[0,1/(k*SS),-y0/k]],np.float32)
    src=G
    if k*SS>2: 
        s=int(k*SS+.01); src=cv2.resize(G,(WWd//s,WHt//s),interpolation=cv2.INTER_AREA); M=np.array([[s/(k*SS),0,-x0/k],[0,s/(k*SS),-y0/k]],np.float32)
    m=cv2.warpAffine(src,M,(W,H),flags=cv2.INTER_LINEAR).astype(np.float32)/255
    if k*SS>2: m=np.clip(m*1.9,0,1)
    if t>HEAL0-.1:                             # the sun's warmth front crosses the panel; grooves close behind it
        h=samp(HN,x0*.5,y0*.5,min(k*.5,1.5)); fr=(t-HEAL0)/(HEAL1-HEAL0)*1.75-.25; reach=np.clip((fr-(X+.5)*.72-(Y+.5)*.28)*2.4+(h-.5)*.7,0,1)
        edge=np.exp(-((reach-.42)/.20)**2)*(m>.03); m=m*np.clip(1-reach*1.25,0,1)
        im+=cv2.GaussianBlur((edge*.9).astype(np.float32),(0,0),5)[...,None]*warm*.8
    if m.max()>.004:
        b=cv2.GaussianBlur(m,(0,0),1.1); dx=cv2.Sobel(b,cv2.CV_32F,1,0); dy=cv2.Sobel(b,cv2.CV_32F,0,1)
        rel=dx*.55+dy*.8; gl=samp(FL,x0*2.3+99,y0*2.3,1.0); lum=(.40+.75*tube*fl+.25*np.exp(-(X*X+Y*Y)*2))*(1-sun)+(.62+.5*glow)*sun
        im*=(1-.62*np.clip(cv2.GaussianBlur(m,(0,0),3.2)*1.2,0,1))[...,None]
        col=(np.array([.80,.88,.96],np.float32)*(1-sun)+np.array([1.0,.86,.76],np.float32)*sun)
        im=im*(1-m[...,None]*.88)+(m*lum*(.80+.5*np.clip(gl,0,1.5)))[...,None]*col
        im+=np.clip(-rel,0,1)[...,None]*.55*col*lum[...,None]; im*=(1-np.clip(rel,0,1)*.6)[...,None]
    v=1-.42*np.clip((X*X*1.6+Y*Y*1.9)*1.6,0,1); return np.clip(im*v[...,None],0,1.6)**(1/1.75)

SHOTS=[(0.0,E0,paint,0,1,(1,1),.5,.5,{})]
CAPS=[(p[3]+.25,(PAGES[i+1][3]-.75 if i+1<len(PAGES) else 27.4),'',p[6],dict(cy=.865,en_size=40)) for i,p in enumerate(PAGES)]
CAPS+=[(31.3,34.9,'الشمس طلعت... والخدش راح.','The sun came up. The scratch is gone.',dict(cy=.70,size=84,en_size=38))]
def over(x,t):
    a=smooth((t-31.9)/.6)*(1-smooth((t-34.6)/.4))
    return tag(x,'TAKAI  ·  SELF-HEALING LAYER 15 μm  ·  SURFACE SCRATCHES FADE WITH HEAT',W/2,H*.862,INK,alpha=a*.9,size=20,track=.28) if a>0 else x
configure(END=END,E0=E0,SHOTS=SHOTS,CAPS=CAPS,OVER=over,CTA_AR='هنا... الخدوش عمرها قصير.',CTA_EN="Scratches don't live long here.   ·   Save your future.")

def sound(out):
    from sfx import Mix,noise,bp,SR,norm,sub
    m=Mix(END); r=np.random.default_rng(3)
    m.add(0,noise(24.5,40,240,1),.055,a=1.2,b=3,peak=False); m.add(0,noise(24,1900,2100,2),.006,a=1,b=2,peak=False)   # garage hum
    m.add(.15,'1558',.35,dur=1.0,wet=.35); m.add(17.4,'1564',.10,hi=900,wet=.6,vt=2.4); m.add(8.7,'718',.05,hi=1200,wet=.7,vt=2.4,dur=.7)
    N=int(END*SR); env=np.zeros(N)                       # the key itself: noise shaped by pen speed
    for a,b,p,_ in STR:
        i,j=int(a*SR),int(b*SR); u=np.linspace(0,1,j-i); env[i:j]=np.maximum(env[i:j],np.sin(np.pi*np.clip(u,0,1))**.45*(.7+.3*r.random())*(1+.25*np.sin(u*(b-a)*2*np.pi*r.uniform(22,34))))
    env=np.convolve(env,np.ones(240)/240,'same'); n=r.normal(0,1,(N,2)); s=norm(bp(n,2600,7800))*.9+norm(bp(n,4300,4700,3))*.7+norm(bp(n,500,1100))*.25
    m.add(0,s*env[:,None],.40,b=.01,wet=.16,vt=1.1)
    m.add(HEAL0-1.0,'2607',.0); m.add(27.0,'1490',.35); m.add(HEAL0-.1,'871',.16,lo=900,wet=.4); m.add(HEAL0,noise(3.0,900,6000,5)*np.linspace(1,0,int(3.0*SR))[:,None]**2,.05,a=.6)
    m.add(23.0,'2472',.30,dur=13,a=5,b=4,lo=700); m.add(29.6,sub(70,38,1.6),.35)
    m.add(E0+.1,sub(62,34,1.8),.5); m.add(E0+.05,'2299',.3)
    m.music('z502650',12.6,.62,((0,0),(1,.75),(21.5,.8),(26.0,.75),(28.2,1.35),(36,1.1),(END,.9)))
    m.save(out)
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='sound': sound(sys.argv[2])
    else: main()
