"""SupaKoto «من الفضا لـ ١٥ ميكرون» / From space to 15 microns: one unbroken dive.
Orbit (NASA) -> Cairo at night (NASA) -> city from a drone, reversed -> a street lamp that becomes a glint on the
paint -> the metallic flakes -> a drawn cross-section of the film, where a surface scratch closes. Then all the way back.
"""
import math, sys, numpy as np, cv2
import sk
from sk import *
END,E0=40.5,35.0
N='/home/user/supakoto/nasa/'; P='/home/user/supakoto/prep/'
DIVE=29.2; BACK=2.5                            # the dive lasts DIVE seconds, the way back BACK
_c={}
def srgb(p,rot=None):
    if p not in _c:
        a=cv2.imread(p); a=cv2.rotate(a,rot) if rot is not None else a; a=cv2.cvtColor(a,cv2.COLOR_BGR2RGB)
        if 'iss025' in p:                      # high-ISO speckle: calm the dark areas, keep every light
            q=cv2.GaussianBlur(cv2.medianBlur(a,5),(0,0),2.2); l=cv2.GaussianBlur(a.max(2).astype(np.float32),(0,0),1.5); m=np.clip((l-85)/60,0,1)[...,None]; a=(q*(1-m)+a*m).astype(np.uint8)
        _c[p]=[a]
        while min(_c[p][-1].shape[:2])>700: _c[p].append(cv2.resize(_c[p][-1],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
    return _c[p]
def view(pyr,cx,cy,sx,sy,rot=0.0):
    l=0; s=max(sx,sy)
    while s*2**l<.5 and l<len(pyr)-1: l+=1
    k=2**l; ca,sa=math.cos(rot),math.sin(rot); X,Y=sx*k,sy*k
    M=np.array([[X*ca,-Y*sa,0],[X*sa,Y*ca,0]],np.float32); c=M[:,:2]@np.array([cx/k,cy/k]); M[:,2]=[W/2-c[0],H/2-c[1]]
    return cv2.warpAffine(pyr[l],M,(W,H),flags=cv2.INTER_CUBIC if s*k>1 else cv2.INTER_LINEAR,borderValue=(2,2,4)).astype(np.float32)/255
def lerp(a,b,u): return a+(b-a)*u
def pw(p,pts): return float(np.interp(p,[a for a,_ in pts],[b for _,b in pts]))
def ez(p,a,b): return smooth((p-a)/(b-a))
def tone(x,g=1.0,b=.02,c=1.12): x=np.clip((x-b)/(1-b),0,None)*g; return np.clip(x,0,1.3)**c
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def tile(n,s,seed):
    r=np.random.default_rng(seed); f=np.fft.rfft2(r.normal(0,1,(n,n))); k=np.hypot(np.fft.fftfreq(n)[:,None],np.fft.rfftfreq(n)[None])
    x=np.fft.irfft2(f*np.exp(-(k*s)**2*2),(n,n)); return (x/x.std()).astype(np.float32)
CL=sum(tile(1024,s,i)*w for i,(s,w) in enumerate([(120,1.),(50,.55),(20,.3),(8,.16)])); CL=(CL-CL.min())/(CL.max()-CL.min())
# ---- 1. orbit, 2. Cairo
def orbit(p):
    v=min(p/8.0,1); s=.47*math.exp(math.log(3.9/.47)*(v**1.75)); u=1-(.47/s)**1.0; u=min(1,u*1.12)
    return s,lerp(2128,2208,u),lerp(1420,1536,u)
def space(p):
    s,cx,cy=orbit(p); a=ez(p,6.7,7.7); x=0
    if a<1: x=tone(view(srgb(N+'iss025e009858.jpg'),cx,cy,s,s,-.05*(1-p/8)),1.18,.035)
    if a>0:
        sb=s/3.78 if p<8 else 3.9/3.78*math.exp((p-8)*.62); an=lerp(.573,1,ez(p,7.2,10.2)); q=tone(view(srgb(N+'iss037e004654.jpg',cv2.ROTATE_90_CLOCKWISE),1690,2040,sb,sb*an,.10*ez(p,7,11)),1.1,.03)
        x=x*(1-a)+q*a
    return x
def clouds(x,p,a,k):
    if a<=0: return x
    z=math.exp(-(p-10.3)*1.2); m=cv2.remap(CL,((xx-W/2)*.42*z+512)%1023,((yy-H/2)*.42*z+400)%1023,cv2.INTER_LINEAR); m=np.clip((m-.62+a*.62)*2.4,0,1)*min(1,a*1.4)
    g=np.exp(-(((xx-W/2)/900)**2+((yy-H/2)/600)**2)); q=cv2.remap(CL,((xx-W/2)*.21*z+300)%1023,((yy-H/2)*.21*z+700)%1023,cv2.INTER_LINEAR)
    v=(np.clip(cv2.remap(CL,((xx-W/2)*.42*z+512)%1023,((yy-H/2)*.42*z+400)%1023,cv2.INTER_LINEAR)*.6+q*.55-.28,0,1)*1.5)**1.6; c=(np.array([.17,.19,.25],np.float32)+np.array([.55,.36,.17],np.float32)*g[...,None])*v[...,None]*1.5
    return x*(1-m[...,None])+c*m[...,None]
_v={}
def vid(name,f):
    c=_v.get(name)
    if c is None: c=_v[name]=[cv2.VideoCapture(P+name),-9,None]
    f=int(max(0,min(f,c[0].get(7)-1)))
    if f!=c[1]:
        if f!=c[1]+1: c[0].set(1,f)
        ok,i=c[0].read(); c[1]=f
        if ok: c[2]=cv2.cvtColor(i,cv2.COLOR_BGR2RGB)
    return c[2]
def zoomv(a,z,cx,cy,ox=.5,oy=.5):              # zoom z on source point (cx,cy), which lands at (ox,oy)
    h,w=a.shape[:2]; s=W/w*z; tx=ox*W-cx*w*s; ty=oy*H-cy*h*s
    tx=min(0,max(W-w*s,tx)); ty=min(0,max(H-h*s,ty)); M=np.array([[s,0,tx],[0,s,ty]],np.float32)
    return cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_AREA if s<.8 else cv2.INTER_CUBIC).astype(np.float32)/255
LAMP=(.592,.512)
def city(p):
    z=1.0+.06*max(0,p-10); q=ez(p,14.9,16.3); z*=math.exp(2.3*q**1.6)
    x=tone(zoomv(vid('city.mp4',(p-10.0)*30),z,lerp(.5,LAMP[0],ez(p,12,15.6)),lerp(.5,LAMP[1],ez(p,12,15.6))),1.15,.03)
    return x+(np.exp(-(((xx-W/2)/(60+1500*q**3))**2+((yy-H/2)/(60+1300*q**3))**2))*1.3*q**2)[...,None]*np.array([1,.86,.62],np.float32)
def car(p):
    q=ez(p,17.6,21.2); f=.0+(p-16)*30*.55; z=1.04*math.exp(1.25*q**1.5)
    x=L.grade((np.clip(zoomv(vid('car.mp4',f),z,.36,.40),0,1)*255).astype(np.uint8),exp=.1,sat=.95,wb=(1,1,1),contrast=1.05)
    g=1-ez(p,15.9,17.0); return x+(np.exp(-(((xx-W/2)/(200+1700*g))**2+((yy-H/2)/(200+1500*g))**2))*1.35*g**1.5)[...,None]*np.array([1,.88,.68],np.float32)
# ---- 3. metallic flakes, endless zoom
_r=np.random.default_rng(8); FK=np.zeros((1024,1024,3),np.float32)
for _ in range(2600):
    c=_r.uniform(0,1024,2); rr=_r.uniform(3,15); a=np.sort(_r.uniform(0,6.28,6)); pts=np.stack([c[0]+rr*np.cos(a)*_r.uniform(.6,1),c[1]+rr*np.sin(a)],1); b=_r.random()**5
    col=np.array([.30,.012,.02])*(.35+_r.random())+b*np.array([1.15,.42,.36])
    for dx in(-1024,0,1024):
        for dy in(-1024,0,1024):
            if -20<c[0]+dx<1044 and -20<c[1]+dy<1044: cv2.fillPoly(FK,[((pts+[dx,dy])*16).astype(np.int32)],col.tolist(),cv2.LINE_AA,4)
def flakes(p):
    e=(p-20)*1.35; x=np.zeros((H,W,3),np.float32); w=0
    for j in range(5):
        o=(e-j)%5; s=.35*2**o; a=math.sin(math.pi*o/5)**2; m=cv2.remap(FK,(((xx-W/2)/s+j*211+512)%1023),(((yy-H/2)/s+j*97+512)%1023),cv2.INTER_LINEAR); x+=m*a; w+=a
    x=x/w*2.1; r=np.exp(-(((xx-W*.5)/1000)**2+((yy-H*.45)/560)**2)); return x*(.25+1.2*r[...,None])
# ---- 4. the film, seen from the side, in microns
HEAL,TPU,ADH=15.,190.,25.
REW=[False]                                    # on the way back out the healed surface stays healed
def section(p):
    k=math.exp(lerp(math.log(3.15),math.log(25.),ez(p,24.0,26.0))); cy=lerp(128,6.5,ez(p,23.9,25.75)); cx=6*math.sin(p*.4)
    X=(xx-W/2)/k+cx; Y=(yy-H*.52)/k+cy
    d=10.5*ez(p,25.75,26.0)*(1-ez(p,26.9,28.5))*(0 if REW[0] else 1); w=lerp(4.6,8.5,ez(p,26.9,28.5)); g=np.exp(-(X/w)**2)
    lip=1.5*d/10.5*(np.exp(-((X-w*1.9)/3.0)**2)+np.exp(-((X+w*1.9)/3.0)**2)); h=d*g-lip+.10*np.sin(X*.7)+.06*np.sin(X*1.9+1); dh=np.gradient(h,axis=1)*k
    D=(Y-h)/np.sqrt(1+dh*dh); Dp=D*k; warm=ez(p,26.3,27.6)*(1-.35*ez(p,28.6,29.2)); W1=np.array([1.,.74,.42],np.float32); IC=np.array([.62,.82,1.],np.float32)
    air=np.zeros((H,W,3),np.float32)+np.array([.012,.014,.02],np.float32)
    sun=np.exp(-(((X-cx)*k/900)**2+((Y+22)*k/520)**2)); air+=sun[...,None]*(IC*.10*(1-warm)+W1*.55*warm)
    ins=np.clip(Dp+.5,0,1); sh=.5+.5*np.sin((X-.55*Y)*k*.0052+p*.7); sh2=.5+.5*np.sin((X-.55*Y)*k*.0137-p*.4+2); shaft=(sh**3*.6+sh2**4*.35)
    foc=1+1.3*(d/10.5)*np.exp(-((X-.1*Y)/(3+.25*np.clip(Y,0,None)))**2)*(np.sin(X*2.2)*.3+.7)
    T=np.array([.13,.22,.31],np.float32); t_=(T*(.55+.9*shaft[...,None]*foc[...,None]*np.exp(-np.clip(Y,0,300)/170)[...,None]))
    Hc=np.array([.20,.30,.38],np.float32)*(1-warm)+np.array([.62,.36,.13],np.float32)*warm; hc=Hc*(.62+.75*shaft[...,None]*foc[...,None])
    A=np.array([.26,.20,.12],np.float32)*(.6+.5*shaft[...,None])
    ed=lambda y: np.clip((Y-y)*k+.5,0,1)[...,None]
    pu=(((X*k)/max(.6,k*.55)+300)%1023).astype(np.float32); pv=((np.clip(Y-HEAL-TPU-ADH,0,None)*k/max(.6,k*.55))%1023).astype(np.float32); PT=cv2.remap(FK,pu,pv,cv2.INTER_LINEAR)*1.25+np.array([.10,.004,.008],np.float32)
    b=hc*(1-ed(HEAL))+t_*ed(HEAL); b=b*(1-ed(HEAL+TPU))+A*ed(HEAL+TPU); b=b*(1-ed(HEAL+TPU+ADH))+PT*ed(HEAL+TPU+ADH)
    for y,a in((HEAL,.42),(HEAL+TPU,.28),(HEAL+TPU+ADH,.5)): b+=(np.exp(-((Y-y)*k/1.4)**2)*a+np.exp(-((Y-y)*k/14)**2)*a*.14)[...,None]*IC
    x=air*(1-ins[...,None])+b*ins[...,None]
    fl=np.clip(.55-dh*.55,.15,1.5); rim=(np.exp(-(Dp/1.7)**2)*1.2+np.exp(-(Dp/16)**2)*.24)*fl; x+=rim[...,None]*(IC*(1-warm)+W1*1.25*warm)
    return x*(1-.45*np.clip((((xx-W/2)/W)**2*1.7+((yy-H/2)/H)**2*1.4)*1.6,0,1))[...,None]
def world(p):
    if p<10.35: x=space(p)
    elif p<16.15: x=city(p)
    elif p<20.4: x=car(p)
    elif p<22.0: x=flakes(p)
    else: x=section(p)
    if 9.2<p<11.5: x=clouds(x,p,1-abs(p-10.35)/1.12,1)
    if 20.4<=p<21.3: a=ez(p,20.4,21.3); x=car(p)*(1-a)+x*a
    if 22.0<=p<22.9: a=ez(p,22.0,22.9); x=flakes(p)*(1-a)+x*a
    return x
def back(t): u=min(1,(t-DIVE)/BACK); u=u*u*(3-2*u); return lerp(28.6,0,u**.82)
SHD=(.55*np.exp(-(((yy-H*.80)/150)**2+((xx-W/2)/760)**2)))[...,None]
def film(t,u):
    x=film_(t,u); a=max(smooth((t-.8)/.6)*(1-ez(t,8,8.6)),ez(t,31.6,32.2)); return x*(1-SHD*a) if a>0 else x
def film_(t,u):
    REW[0]=t>=DIVE
    if t<DIVE: return world(t)
    if t<DIVE+BACK:
        n=5; f=0
        for i in range(n): f=f+np.clip(world(back(t+i/n/FPS)),0,1.4)
        f=f/n; v=abs(back(t+1/FPS)-back(t)); z=1+min(.05,v*.045); acc=f        # radial smear with speed
        for j in range(1,4): acc=acc+cv2.warpAffine(f,np.array([[z**j,0,W/2*(1-z**j)],[0,z**j,H/2*(1-z**j)]],np.float32),(W,H),borderMode=cv2.BORDER_REFLECT)
        return acc/4
    v=t-DIVE-BACK; return tone(view(srgb(N+'iss025e009858.jpg'),2128,1420,.47-.006*v,.47-.006*v,-.05),1.18,.035)
SHOTS=[(0.0,E0,film,0,1,(1,1),.5,.5,{})]
CAPS=[(1.0,4.3,'من هنا... كلنا نقط نور.',"From up here, we're all points of light."),
      (5.0,8.0,'وكل نقطة... بيت. شارع. حد.','And every point is a home. A street. Someone.'),
      (11.3,14.4,'وعربية... صاحبها تعب فيها.','And a car somebody worked hard for.'),
      (16.9,19.2,'قرّب.','Closer.'),(19.7,21.7,'كمان.','Closer.'),
      (23.0,25.6,'بين الدنيا وعربيتك... الفيلم ده.','Between the world and your car: this film.'),
      (25.95,26.95,'الدنيا خربشت.','The world scratched.',dict(cy=.86)),(27.05,28.9,'والدفا... قفلها.','And the warmth closed it.',dict(cy=.86)),
      (31.9,34.7,'١٥ ميكرون... بينك وبين الدنيا دي كلها.','15 microns. Between you and all of this.')]
ALT=[(0,408e3),(4,330e3),(8,60e3),(10.3,6e3),(14.9,120),(16.2,6),(17.6,1.2),(20.4,.02),(22,.0009),(22.9,270e-6),(26.0,15e-6),(40,15e-6)]
def alt(p): return math.exp(np.interp(p,[a for a,_ in ALT],[math.log(b) for _,b in ALT]))
def fmt(m): return (f'{m/1e3:,.0f}' if m>=1e4 else f'{m/1e3:.1f}','km') if m>=1e3 else (f'{m:,.0f}','m') if m>=10 else (f'{m:.1f}','m') if m>=1 else (f'{m*100:.0f}','cm') if m>=.01 else (f'{m*1e3:.1f}','mm') if m>=1e-3 else (f'{m*1e6:.0f}','μm')
def over(x,t):
    p=t if t<DIVE else back(t) if t<DIVE+BACK else 0; a=smooth((t-.4)/.6)*(1-smooth((t-34.4)/.4))
    n,u=fmt(alt(p)); y=BAR+64; X0=96
    m=text_alpha(n,L.FONT_EN,72); x=put(x,m,INK,left=X0-40,cy=y,alpha=a,shadow=.5); w=ImageFont.truetype(L.FONT_EN,72).getlength(n)
    x=put(x,text_alpha(u,INTER_M,28),RED*1.35,left=X0-40+w+14,cy=y+14,alpha=a,shadow=.4)
    ly0,ly1=BAR+130,H-BAR-60; lp=(math.log(408e3)-math.log(alt(p)))/(math.log(408e3)-math.log(15e-6))   # the ruler
    X=100; x[ly0:ly1,X:X+2]=x[ly0:ly1,X:X+2]*(1-.35*a)+INK*.35*a
    for i in range(11): yy_=int(ly0+(ly1-ly0-2)*i/10); x[yy_:yy_+2,X:X+(16 if i%5==0 else 9)]=x[yy_:yy_+2,X:X+(16 if i%5==0 else 9)]*(1-.5*a)+INK*.5*a
    yp=int(ly0+(ly1-ly0-3)*lp); x[yp-1:yp+3,X-8:X+30]=x[yp-1:yp+3,X-8:X+30]*(1-a)+RED*1.4*a
    if 22.9<t<DIVE:
        k=math.exp(lerp(math.log(3.15),math.log(25.),ez(p,24.0,26.0))); cy=lerp(128,6.5,ez(p,23.9,25.75))
        for y0,y1,s in((0,15,'SELF-HEALING LAYER   15 μm'),(15,205,'TPU   130–240 μm'),(205,230,'ADHESIVE   25 μm'),(230,268,'YOUR PAINT')):
            sy=((y0+y1)/2-cy)*k+H*.52
            if y0==15: sy=min(max(sy,(18-cy)*k+H*.52+34),H*.76)
            b=smooth((t-23.0)/.5)*smooth((H*.775-sy)/40)*smooth((sy-BAR-20)/30)
            if b>0:
                x=put(x,text_alpha(s,INTER_M,22,track=.16),INK,right=W-90,cy=sy,alpha=b*.92,shadow=.6)
    return x
configure(END=END,E0=E0,SHOTS=SHOTS,CAPS=CAPS,OVER=over,CTA_AR='١٥ ميكرون. وفوقهم راحة بال.',CTA_EN='15 microns of peace of mind.   ·   Save your future.')
def sound(out):
    from sfx import Mix,sub,noise,SR,bp,norm
    m=Mix(END); n=int(DIVE*SR); t=np.arange(n)/SR; r=np.random.default_rng(2).normal(0,1,(n,2))
    m.add(0,'1177',.30,dur=11,a=1.5,b=2.5,hi=900); m.add(9.3,norm(bp(r[:int(2.4*SR)],200,2400))*np.hanning(int(2.4*SR))[:,None],.28,a=.1,b=.1)
    m.add(10.6,'2932',.22,dur=5.6,a=.9,b=.4); m.add(12.6,'718',.06,dur=.6,hi=1500,wet=.5,pan=.4)
    m.add(14.9,norm(bp(r[:int(1.35*SR)],300,6000))*(np.linspace(0,1,int(1.35*SR))**2.5)[:,None],.36,b=.02); m.add(16.15,sub(74,34,1.6),.7); m.add(16.15,'1492',.0)
    m.add(20.2,norm(bp(r[:int(2.2*SR)],120,900))*np.hanning(int(2.2*SR))[:,None],.35); m.add(22.3,'2310',.0); m.add(22.4,sub(52,40,2.5),.5)
    m.add(25.72,'2799',.40,dur=.5,rate=.8,wet=.35); m.add(25.75,sub(90,40,.6),.45)
    m.add(26.9,'871',.20,lo=700,wet=.4,vt=2); m.add(27,noise(1.6,1500,7000,4)*np.linspace(1,0,int(1.6*SR))[:,None],.04,a=.4)
    k=int(BACK*SR); u=np.linspace(0,1,k); m.add(DIVE,norm(bp(np.random.default_rng(6).normal(0,1,(k,2)),250,5200))*(np.sin(np.pi*u)**.8)[:,None],.50); m.add(DIVE+BACK-.15,sub(80,28,2.6),1.0,b=.4); m.add(DIVE+BACK-.15,'2299',.35,b=.5)
    m.add(DIVE+BACK,'1177',.25,dur=5,a=.6,b=1.5,hi=900)
    m.music('i304329',7.4,.62,((0,0),(1.5,.9),(15,1),(22.6,.7),(25.7,.55),(DIVE,.75),(DIVE+BACK-.1,.9),(DIVE+BACK,1.05),(END,.9)))
    m.save(out)
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='sound': sound(sys.argv[2])
    else: main()
