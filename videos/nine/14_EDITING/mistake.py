"""SUPAKOTO 4 'Find it': ten seconds to spot what we did to this car."""
from eng import *
G='/home/user/supakoto/gallery/'; DUR=29.6; E0=25.2
_p={}
def ph(n):
    if n not in _p:
        _p[n]=cv2.imread(f'{G}{n}.webp')[...,::-1].astype(np.float32)/255
        if n=='sk-193': _p[n]=tint(_p[n])
    return _p[n]
def tint(a):
    """dark glass: a technician and a seat cover behind the windscreen are false clues, and he never agreed to be one"""
    k=1/1.05777; P=np.array([(236,818),(404,643),(600,636),(905,640),(924,700),(898,868),(720,856),(560,836),(420,822)],np.float32)*k+(307,0); m=np.zeros(a.shape[:2],np.float32); cv2.fillPoly(m,[np.int32(P*8)],1.,cv2.LINE_AA,3)
    r=np.zeros_like(m); cv2.fillPoly(r,[np.int32((np.array([(604,650),(764,652),(762,676),(606,668)],np.float32)*k+(307,0))*8)],1.,cv2.LINE_AA,3); m=cv2.GaussianBlur(m*(1-r),(0,0),2.2)[...,None]
    g=cv2.GaussianBlur(a,(0,0),16).mean(2,keepdims=True); y=np.linspace(0,1,a.shape[0],dtype=np.float32)[:,None,None]; dark=np.array([.020,.026,.034],np.float32)+g*np.array([.060,.075,.092],np.float32)+a.mean(2,keepdims=True)*.035+np.clip((.36-y)*.5,0,.03); return a*(1-m)+dark*m
def view(n,cx,cy,z,out=(W,H)):
    """crop of a photo: centre in 0..1, z = zoom over 'fills the frame'"""
    a=ph(n); h,w=a.shape[:2]; k=max(out[0]/w,out[1]/h)*z; M=np.float32([[k,0,out[0]/2-cx*w*k],[0,k,out[1]/2-cy*h*k]])
    M[0,2]=min(0,max(out[0]-w*k,M[0,2])); M[1,2]=min(0,max(out[1]-h*k,M[1,2])); return cv2.warpAffine(a,M,out,flags=cv2.INTER_LANCZOS4 if k>1 else cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE),M
def body(x):
    """soft mask of the blue paint"""
    hsv=cv2.cvtColor(np.clip(x,0,1),cv2.COLOR_RGB2HSV); m=((hsv[...,0]>205)&(hsv[...,0]<245)&(hsv[...,1]>.5)&(hsv[...,2]>.12)).astype(np.float32); return cv2.GaussianBlur(m,(0,0),5)
_s={}
def shade(x,top=.985,bot=.992):
    if 's' not in _s: v=np.linspace(0,1,H,dtype=np.float32)[:,None,None]; _s['s']=(np.clip((.24-v)/.17,0,1)**.8,np.clip((v-.74)/.16,0,1)**.7)
    a,b=_s['s']; return x*(1-a*top)*(1-b*bot)
HERO='sk-193'; T0,T1=3.0,13.2
KEY=[(0,.44,.46,1.0),(5.4,.44,.48,1.06),(8.9,.44,.50,1.12),(9.25,.45,.53,1.75),(10.8,.46,.53,1.85),(11.15,.40,.50,2.9),(13.2,.42,.50,3.05),(13.5,.42,.50,3.05),(14.9,.44,.47,1.0),(18.8,.44,.48,1.08)]
def cam(t):
    for a,b in zip(KEY,KEY[1:]):
        if t<=b[0]: u=sm((t-a[0])/(b[0]-a[0])); return tuple(lerp(a[i],b[i],u) if i<3 else a[3]*(b[3]/a[3])**u for i in(1,2,3))
    return KEY[-1][1:]
LENS=[(3.4,.60,.50),(4.8,.36,.60),(5.6,.36,.60),(6.5,.20,.64),(7.3,.20,.64),(8.3,.66,.62),(8.9,.66,.62)]
if not V: LENS=[(3.4,.60,.46),(4.8,.37,.495),(5.6,.37,.495),(6.5,.17,.485),(7.3,.17,.485),(8.3,.67,.505),(8.9,.67,.505)]      # widescreen: across the bonnet, clear of the captions
def lens(x,t):
    k=win(t,3.4,9.0,.35,.25)
    if k<=0: return x
    px,py=LENS[-1][1:]
    for a,b in zip(LENS,LENS[1:]):
        if t<=b[0]: u=sm((t-a[0])/(b[0]-a[0])); px,py=lerp(a[1],b[1],u),lerp(a[2],b[2],u); break
    _,M=view(HERO,*cam(t)); h,w=ph(HERO).shape[:2]; X,Y=px*w*M[0,0]+M[0,2],py*h*M[1,1]+M[1,2]; R=int((205 if V else 165)*k); s=2*R
    z=np.float32([[M[0,0]*2.1,0,R-px*w*M[0,0]*2.1],[0,M[1,1]*2.1,R-py*h*M[1,1]*2.1]]); L=cv2.warpAffine(ph(HERO),z,(s,s),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    yy,xx=np.mgrid[0:s,0:s].astype(np.float32); r=np.hypot(xx-R,yy-R); m=np.clip(R-3-r,0,1)[...,None]; ring=np.clip(1-abs(r-(R-5))/4,0,1)[...,None]; L=L*(1.06-.25*np.clip(r/R,0,1)[...,None]**4)
    x0,y0=int(X-R),int(Y-R); xa,ya,xb,yb=max(0,x0),max(0,y0),min(W,x0+s),min(H,y0+s); c=(slice(ya-y0,yb-y0),slice(xa-x0,xb-x0)); q=x[ya:yb,xa:xb]
    sh=cv2.GaussianBlur((m[...,0]),(0,0),16)[...,None]; q*=1-.35*sh[c]; q[:]=q*(1-m[c])+L[c]*m[c]; q[:]=q*(1-ring[c])+INK*ring[c]; cv2.line(x,(int(X+R*.72),int(Y+R*.72)),(int(X+R*1.12),int(Y+R*1.12)),(.96,.955,.94),13,cv2.LINE_AA); return x
def clock(x,t):
    k=win(t,T0,T1+.5,.3,.3)
    if k<=0 : return x
    left=max(0.,T1-t); n=min(10,math.ceil(left-1e-6)); cx,cy=W/2,H*.135 if V else H*.17; R=82; hot=n<=3; c=RED*1.2 if hot else INK; b=np.zeros((H//3,W),np.float32); cv2.ellipse(b,(int(cx),int(cy)),(R,R),-90,0,360,.25,6,cv2.LINE_AA); cv2.ellipse(b,(int(cx),int(cy)),(R,R),-90,0,360*left/(T1-T0),1,8,cv2.LINE_AA)
    x[:H//3]=x[:H//3]*(1-b[...,None]*k)+c*b[...,None]*k; p=(left%1); d=str(n).translate(str.maketrans('0123456789','٠١٢٣٤٥٦٧٨٩')); return put(x,txt(d,ARB,int(92*(1+.10*p**6))),c,cx,cy-4,k,.5)
MORE=['sk-186','sk-197','sk-199','sk-177','sk-185']; B0=18.75; BD=.5
vo=Voice('mistake',[(.35,.08,5.1),(7.0,6.0,6.75),(9.0,7.35,8.25),(10.85,8.85,9.9),(13.55,10.4,11.5),(15.1,11.96,15.1),(21.75,16.15,19.36)])
CAP=[(.35,2.1,'قدّامك عشر ثواني','You have ten seconds'),(2.4,4.65,'في العربية دي حاجة إحنا اللي عملناها','There is something on this car that we did'),(4.8,5.7,'طلّعها','Find it'),(7.0,7.8,'ها؟','Well?'),(9.0,9.9,'قرّب','Closer'),(10.85,12.,'قرّب كمان','Closer still'),(13.55,14.7,'مش لاقي؟','Nothing?'),(15.1,17.0,'العربية دي عليها فيلم حماية','This car is wearing protection film'),(17.1,18.4,'من ساعة ما بصّيت','Since you started looking'),(21.75,23.4,'أحسن شغل بنعمله','The best work we do'),(23.5,25.0,'محدش بياخد باله منه','is the work nobody notices')]
def draw(t):
    if t>=E0: return sk_end(t-E0,'مش باين؟ يبقى شغلنا','You can’t see it? Then it’s ours.')
    if B0<=t<B0+BD*len(MORE):
        i=int((t-B0)/BD); u=(t-B0)/BD-i; x,_=view(MORE[i],.5,.5,1.10-.05*eo(u)); x=shade(x,.985,.992); x*=1+.5*(1-sm(u/.18)); return x if os.environ.get('CLEAN') else put(x,txt('ودي' if i<len(MORE)-1 else 'ودي كمان',ARB,118),INK,W/2,H*.76 if V else H*.8,1,.6)
    if t>=B0+BD*len(MORE): u=(t-21.25)/4; x,M=view(HERO,.30+.10*u,.505,2.0+.1*u); x=shade(x,.9,.97); f=lerp(-.3,1.3,sm((t-22.)/2.6))
    else:
        x,M=view(HERO,*cam(t)); x=shade(x); f=lerp(-.3,1.35,sm((t-15.2)/2.6)) if t>15 else -9; x*=.35+.65*sm(t/.5)
    if f>-1:                      # one slow line of light runs over the paint: that is the film
        yy,xx=np.mgrid[0:H,0:W].astype(np.float32); d=(xx*.94+yy*.34)/W-f*1.6; g=np.exp(-(d/.05)**2)*.42+np.exp(-(d/.006)**2)*.8; m=body(x*1.1); x=x+(g*m)[...,None]*np.array([.80,.92,1.05],np.float32)
    x=lens(x,t); x=clock(x,t); a=sm((t-T1)/.08)*(1-sm((t-T1-.08)/.35)); x=x*(1-.6*a); return spoken(x,t,CAP,cy=H*.80 if V else H*.85)
def sound(m):
    vo.lay(m,1.0)
    for i in range(10): m.add(T0+(T1-T0)*i/10,'1061',.20 if i<7 else .32,dur=.4,rate=1.0 if i<7 else 1.15)
    m.add(T1,sub(90,40,.9),.5); m.add(8.95,'2607',.22,rate=1.1); m.add(10.95,'2607',.26,rate=.95); m.add(13.75,'2604',.16)
    for i in range(5): m.add(B0+i*BD,'1133',.30); m.add(B0+i*BD,sub(80,48,.25),.35)
    m.add(15.6,'871',.05,lo=1500,dur=2.4); m.add(E0,sub(70,40,1.4),.4)
    m.music('z651358',0,.42,((0,.55),(3,.8),(13.1,1.0),(13.25,0),(14.9,0),(15.1,.5),(18.7,1.1),(21.3,.6),(25,.9),(29,.6)))
    for t,a,b in vo.s: m.dip(t,t+b-a,.38)
if __name__=='__main__': mk('mistake',draw,DUR,sound)
