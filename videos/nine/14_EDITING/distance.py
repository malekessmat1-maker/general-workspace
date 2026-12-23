"""TAKAI 3 'The distance': one stone, from a lorry's tyre to your bonnet. Every metre is yours. The last 0.27 mm is theirs."""
from eng import *
from eng import _dis
DUR=36.2; E0=30.8; P='/home/user/nine/raw/stone/'
def png(n,fb=None):
    p=P+n+'.png'
    if not os.path.exists(p): p=P+fb+'.png'
    a=cv2.imread(p,-1).astype(np.float32)/255; return np.dstack([a[...,2::-1],a[...,3]]) if a.shape[2]==4 else a[...,::-1]
_c={}
def C(k,f):
    if k not in _c: _c[k]=f()
    return _c[k]
YY,XX=np.mgrid[0:H,0:W].astype(np.float32); U=min(W,H)/1080
def nz(h,w,s,seed): p=int(s*4)+2; a=cv2.GaussianBlur(np.pad(np.random.default_rng(seed).normal(0,1,(h,w)).astype(np.float32),p,mode='wrap'),(0,0),s)[p:-p,p:-p]; return (a-a.min())/(a.max()-a.min())
# ---- the road: a real sky and verge, and asphalt that runs under us
def pano():
    os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'; a=cv2.imread('/home/user/supakoto/r4/hdr/derelict_highway_midday.hdr',-1)[...,::-1]; a=a*(.30/np.median(a)); a=a/(1+a*.55); a=np.clip(a,0,1)**(1/2.2); a=np.roll(a,a.shape[1]//2-int(a.shape[1]*.294),1); return cv2.GaussianBlur(a.astype(np.float32),(0,0),.6)
F_=2015*U; HZ=H*.47
def sky():
    a=C('p',pano); h,w=a.shape[:2]; x=(XX-W/2)/F_; y=(YY-HZ)/F_; lo=np.arctan(x); la=np.arctan(y*np.cos(lo)); return cv2.remap(a,(lo/(2*math.pi)+.5)*w,(la/math.pi+.5)*h+h*.003,cv2.INTER_CUBIC)
def road(dist,blur,cam=.95):
    """dist = metres already run, blur = metres run during the shutter"""
    tx=C('tx',lambda:np.pad(nz(1024,1024,.9,1)*.72+nz(1024,1024,9,3)*.10+nz(1024,1024,40,2)*.18,((0,1),(0,1)),mode='wrap'))
    y=np.maximum(YY-HZ,1.5)/F_; Z=cam/y; X=(XX-W/2)/F_*Z; a=0
    for i in range(5): a=a+cv2.remap(tx,((X+20)*210)%1024,((Z+dist+blur*i/5)*210)%1024,1)
    near=np.clip(1.6-Z/9,0,1); a=.5+(a/5-.5)*near*1.5
    g=np.array([.42,.40,.375],np.float32)*(.55+.80*a)[...,None]; ln=0
    for i in range(5): q=((Z+dist+blur*i/5)%9.); ln=ln+(np.abs(X+1.95)<.075)*(q<3.6)
    ed=(np.abs(X-2.15)<.07).astype(np.float32); ln=cv2.GaussianBlur((ln/5*.75+ed*.62).astype(np.float32),(0,0),1.2); g=g*(1-ln[...,None])+np.array([.86,.84,.78],np.float32)*ln[...,None]
    sh=np.clip((np.abs(X)-3.1)/.5,0,1)[...,None]; g=g*(1-sh)+np.array([.60,.50,.37],np.float32)*(.72+.42*a)[...,None]*sh; return g,np.clip((YY-HZ)/(3*U),0,1)[...,None],Z
def golf():
    a=cv2.imread('/home/user/nine/cars/sk-165.png',-1).astype(np.float32)/255; a=a[...,[2,1,0,3]][255:1035,255:1425].copy(); h,w=a.shape[:2]
    y0=int(h*.72); a[y0:,w//2:]=np.where((np.arange(w//2,w)[None,:,None]>w*.60),a[y0:,:w-w//2][:,::-1],a[y0:,w//2:])                         # the photo's lower right corner carries a caption: use the clean left one
    yy=np.linspace(0,1,h)[:,None,None]; a[...,:3]*=1-.93*np.clip((yy-.80)/.07,0,1); a[...,:3]=np.clip(a[...,:3]*1.35*np.array([1.03,1.,.95]),0,1); 
    def mirror(x0,x1,y0,y1,f):                                                             # papers in the windscreen, signs reflected in the bonnet: use the clean right side
        m=np.zeros((h,w),np.float32); m[y0:y1,x0:x1]=1; m=cv2.GaussianBlur(m,(0,0),f)[...,None]; o=np.zeros_like(a[...,:3]); xs=np.clip(2*584-np.arange(w),0,w-1); o=a[:,xs,:3]; a[...,:3]=a[...,:3]*(1-m)+o*m
    mirror(322,470,38,132,7); mirror(150,440,196,246,7)
    x0,x1=506,654; L=a[:,x0-6:x0,:3].mean(1,keepdims=True); R=a[:,x1:x1+6,:3].mean(1,keepdims=True); u=np.linspace(0,1,x1-x0,dtype=np.float32)[None,:,None]; f=L*(1-u)+R*u; m=np.zeros((h,w),np.float32); cv2.circle(m,(580,411),67,1,-1,cv2.LINE_AA); m=cv2.GaussianBlur(m,(0,0),2.)[:,x0:x1,None]; a[:,x0:x1,:3]=a[:,x0:x1,:3]*(1-m)+f*m      # no carmaker's badge in a TAKAI film
    a[...,:3]*=a[...,3:]; return a.astype(np.float32)
def flight(t,d,run,k,blur,sx,sy,ss,dof):
    """d = metres to the car; k = stone picture; blur = metres run in the shutter"""
    x=C('sk',sky)*1.0; g,m,Z=road(run,blur); x=x*(1-m)+g*m; hz=np.exp(-((YY-HZ)/(26*U))**2)[...,None]; x=x*(1-.42*hz)+np.array([.80,.76,.68],np.float32)*.42*hz
    a=C('g',golf); w=1.80*F_/d; f=w/(a.shape[1]*.985); cy=HZ+.95*F_/d; M=np.float32([[f,0,W/2-f*a.shape[1]/2],[0,f,cy-f*a.shape[0]*.955]]); src=a
    if f<.5: src=C(('g',int(math.log2(f)*4)),lambda:cv2.GaussianBlur(a,(0,0),.42/f)); 
    c=cv2.warpAffine(src,M,(W,H),flags=cv2.INTER_LINEAR if f<1 else cv2.INTER_CUBIC); shw=np.exp(-(((XX-W/2)/(w*.56))**2)**2-((YY-cy+2)/(max(3.,w*.055)))**2)[...,None]; x=x*(1-.72*shw*m); x=x*(1-c[...,3:])+c[...,:3]*(1-.30*min(1,d/45))+np.array([.80,.76,.68],np.float32)*c[...,3:]*.30*min(1,d/45)
    if d>6:                                                        # heat over the asphalt, far away
        am=1.7*U*min(1,d/22)*np.exp(-((YY-HZ-8*U)/(46*U))**2); x=cv2.remap(x,XX+am*np.sin(YY*.21/U+t*9)+am*.6*np.sin(YY*.47/U-t*13),YY,1)
    if dof>.4: x=cv2.GaussianBlur(x,(0,0),dof*U)
    return stone(x,k,sx,sy,ss) if ss>1 else x
def stone(x,k,sx,sy,ss,bl=0):
    i=int(k)%28; f=k-int(k); s=C(('s',i),lambda:png('stone_%02d'%i,'stone_03')); s2=C(('s',(i+1)%28),lambda:png('stone_%02d'%((i+1)%28),'stone_03')); q=[]
    for a in((s,s2) if f>.02 else (s,)):
        p=a.copy(); p[...,:3]*=p[...,3:]; z=ss*U/p.shape[1]*1.9; M=cv2.getRotationMatrix2D((p.shape[1]/2,p.shape[0]/2),0,z); M[:,2]+=(sx*W-p.shape[1]/2,sy*H-p.shape[0]/2); q.append(cv2.warpAffine(p if z>.5 else cv2.GaussianBlur(p,(0,0),.4/z),M,(W,H),flags=cv2.INTER_LINEAR))
    p=q[0] if len(q)==1 else q[0]*(1-f)+q[1]*f
    if bl: p=cv2.GaussianBlur(p,(0,0),bl)
    return x*(1-p[...,3:])+np.clip(p[...,:3]*1.35,0,1)*np.array([1.05,1.,.93],np.float32)
# ---- time: it crawls while you think, and jumps in between
B=[(4.2,40.),(7.0,22.),(10.0,10.),(13.2,3.6)]; BE=16.4                 # each beat: start, metres to the bonnet
def where(t):
    for i,(a,d) in enumerate(B):
        e=B[i+1][0] if i+1<len(B) else BE; n=B[i+1][1] if i+1<len(B) else 2.3; h=e-.42
        if t<h or i+1==len(B): return d-(d*.045)*(t-a)/(e-a),.02,i,t-a
        if t<e: u=(t-h)/.42; u=u*u*(3-2*u); return lerp(d*.955,n,u),1.6*math.sin(math.pi*u),i,t-a
SEQ={'near':[(20.5,0),(21.3,1),(22.1,2),(22.8,3),(23.4,4)],'micro':[(23.4,0),(24.1,1),(24.7,2),(25.15,3),(25.5,4),(25.75,5),(27.3,5),(27.7,6),(28.0,7),(28.25,8)]}
FB={'near':'near_01','micro':'micro_05'}
def seq(n,t):
    L=SEQ[n]; i=max([j for j,q in enumerate(L) if t>=q[0]],default=0); A=C((n,L[i][1]),lambda:big(png('%s_%02d'%(n,L[i][1]),FB[n])))
    if i+1>=len(L) or L[i+1][1]==L[i][1]: return A
    k=(t-L[i][0])/(L[i+1][0]-L[i][0]); Bb=C((n,L[i+1][1]),lambda:big(png('%s_%02d'%(n,L[i+1][1]),FB[n]))); key=('fl',n,i)
    if key not in _c:
        for q in[q for q in _c if isinstance(q,tuple) and q[0]=='fl']: _c.pop(q)
        g=[(cv2.resize(q[...,1],(W//3,H//3))*255).clip(0,255).astype(np.uint8) for q in(A,Bb)]; _c[key]=[cv2.resize(_dis.calc(p,q,None),(W,H))*3 for p,q in(g,g[::-1])]
    a,b=_c[key]; wa=cv2.remap(A,XX-a[...,0]*k,YY-a[...,1]*k,1,borderMode=cv2.BORDER_REPLICATE); wb=cv2.remap(Bb,XX-b[...,0]*(1-k),YY-b[...,1]*(1-k),1,borderMode=cv2.BORDER_REPLICATE); return wa*(1-k)+wb*k
FX0,FY0,FW=(655,30,420) if V else (640,120,600)                       # the part of the photo we use: bonnet and lamp, no badge, no caption
def bonnet():
    a=cv2.imread('/home/user/supakoto/gallery/sk-166.webp')[...,::-1].astype(np.float32)/255; h=int(round(FW*H/W)); c=cv2.resize(a[FY0:FY0+h,FX0:FX0+FW],(W,H),interpolation=cv2.INTER_CUBIC); k=W/FW
    P=np.array([(0,516),(440,482),(640,452),(1050,350),(1072,250),(1050,170),(1000,60),(960,-40),(0,-40)],np.float32); m=np.zeros((H,W),np.float32); cv2.fillPoly(m,[np.int32((P-(FX0,FY0))*k)],1.,cv2.LINE_AA); m=cv2.GaussianBlur(m,(0,0),5*U)[...,None]
    d=np.clip(np.abs(YY/H-(.40 if V else .52))*1.5-.12,0,1)[...,None]; c=c*(1-d)+cv2.GaussianBlur(c,(0,0),6*U)*d; g=c.mean(2,keepdims=True); fl=np.random.default_rng(5).random((H//2,W//2)).astype(np.float32)**90; fl=cv2.GaussianBlur(cv2.resize(fl,(W,H)),(0,0),1.1*U)[...,None]*m*(1-d)*.26      # the flakes in the paint, only where it is sharp
    return np.clip((g+(c-g)*1.18)*1.30+fl*np.array([.8,.95,1.2],np.float32),0,1).astype(np.float32),m
def spr(k,ss,ang=0,flip=False,bl=0):
    i=int(k)%28; f=k-int(k); q=[]
    for n in(i,(i+1)%28): p=C(('s',n),lambda:png('stone_%02d'%n,'stone_03')).copy(); p[...,:3]*=p[...,3:]; q.append(p)
    p=q[0]*(1-f)+q[1]*f; p=p[::-1] if flip else p; z=ss*U/p.shape[1]*1.9; return p,z
def lay(p,z,x,y): M=np.float32([[z,0,x*W-p.shape[1]/2*z],[0,z,y*H-p.shape[0]/2*z]]); return cv2.warpAffine(p,M,(W,H),flags=cv2.INTER_LINEAR if z>.5 else cv2.INTER_AREA)
def fall(t):
    """30 cm to 3 cm: the stone comes down on the real paint and its own reflection rises to meet it"""
    bg,m=C('bn',bonnet); u=(t-16.4)/4.1; h=lerp(1.,.13,u**.92); tx,ty=(.57,.415) if V else (.56,.55); ss=lerp(215,265,u) if V else lerp(170,210,u); r=ss*U*.40/H
    x=tx+.36*h; y=ty-r-.19*h; yr=ty+r*.75+.17*h; k=9+t*1.9; z0=1+.05*u; p,z=spr(k,ss); f,_=spr(k,ss,flip=True)
    R=cv2.GaussianBlur(lay(f,z*.94,x+.01,yr),(0,0),(2.5+13*h)*U)*m; o=bg*(1-R[...,3:]*(.86-.30*h))+R[...,:3]*(.50-.18*h)
    sh=np.exp(-(((XX/W-tx-.10*h)/(.085+.10*h))**2+((YY/H-ty)/(.012+.03*h))**2))[...,None]*m; o=o*(1-sh*(.62-.50*h))
    S_=lay(p,z,x,y); S_=S_ if h<.25 else cv2.GaussianBlur(S_,(0,0),max(.3,(h-.25)*4.5*U)); o=o*(1-S_[...,3:])+S_[...,:3]*np.array([1.10,1.04,.96],np.float32)
    return np.clip(cv2.warpAffine(o,np.float32([[z0,0,tx*W*(1-z0)],[0,z0,ty*H*(1-z0)]]),(W,H),borderMode=cv2.BORDER_REPLICATE),0,1).astype(np.float32)
def near(t):
    """3 cm to nothing: rendered paint, sharp only where the stone will land"""
    P=C('np',lambda:side(png('near_08','near_01'),(.612,.70))); u=(t-20.5)/2.9; h=1-.975*u**1.12; z0=lerp(1.08,1.26,sm(u)); tx,ty=(.50,.612) if V else (.50,.70); ss=lerp(395,470,u) if V else lerp(330,400,u); r=ss*U*.40/H; k=16+t*1.1
    x=tx+.20*h; y=ty-r*.77-.200*h; yr=ty+r*.77+.215*h; p,z=spr(k,ss); f,_=spr(k,ss,flip=True)
    R=cv2.GaussianBlur(lay(f,z*.96,x+.006,yr),(0,0),(3.5+15*h)*U); o=P*(1-R[...,3:]*(.80-.35*h))+R[...,:3]*(.34-.16*h)
    sh=np.exp(-(((XX/W-tx-.05*h)/(.11+.08*h))**2+((YY/H-ty)/(.010+.022*h))**2))[...,None]; o=o*(1-sh*(.70-.48*h)); S_=lay(p,z,x,y); o=o*(1-S_[...,3:])+S_[...,:3]*np.array([.92,.94,.98],np.float32)
    return np.clip(cv2.warpAffine(o,np.float32([[z0,0,tx*W*(1-z0)],[0,z0,ty*H*(1-z0)]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*1.28,0,1).astype(np.float32)
_K=dict(t=[23.4,24.1,24.7,25.15,25.5,25.75,27.3,27.7,28.0,28.25,28.5],dy=[-247,-132,-60,-20,-3,0,0,-1,-75,-237,-420],dx=[-20,-11,-5,-2,0,0,0,0,9,27,34],f=[0,1,2,3,4,5,5,6,7,8,9])
XL,XR=(70,60) if V else (96,83)
MW,MH,MK=(608,1080,1.) if V else (1216,684,1.375); MY=lambda y: int(round(MH/2+(y-540)*MK))      # the wide set is its own camera: 190 px per mm instead of 138
HN='' if V else 'h'
def rock():
    """the stone alone, lifted off the frames and stitched wider than the picture, so it can fly in and out; and the paint without it"""
    F=[png(f'micro{HN}_%02d'%i,f'micro{HN}_05') for i in range(10)]
    def cut(a,top):
        bg=((a[...,2]-a[...,0])>.075)&(a.max(2)>.33); m=(~bg).astype(np.uint8); m[top:]=0; m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)); n,l,st,_=cv2.connectedComponentsWithStats(m); m=(l==l[3,MW//2]).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(1-m)
        for i in range(1,n):
            if st[i,4]<4000: m[l==i]=1
        return np.clip((cv2.GaussianBlur(m.astype(np.float32),(0,0),.8)-.5)*2.2+.42,0,1)
    Wd=MW+XL+XR; S=np.zeros((MH,Wd,3),np.float32); m=np.zeros((MH,Wd),np.float32); G=np.zeros((MH,Wd),np.float32)
    for i,dx,dy,top in((0,-41,-247,560),(8,57,-237,560),(1,-21,-132,560),(7,17,-75,560),(2,-9,-60,560),(3,-2,-20,582)):                 # later ones lie on top, feathered at their edges
        dx*=MK; dy*=MK; top=MY(top); M=np.float32([[1,0,XL-dx],[0,1,-dy]]); e=np.ones((MH,MW),np.float32); e*=np.clip((np.minimum(np.arange(MW),MW-1-np.arange(MW))+1)/14,0,1)[None]*np.clip((np.arange(MH)+1)/14,0,1)[:,None]
        c=cv2.warpAffine(F[i],M,(Wd,MH),borderMode=cv2.BORDER_REPLICATE); q=cv2.warpAffine(cut(F[i],top),M,(Wd,MH),borderMode=cv2.BORDER_REPLICATE); w=cv2.warpAffine(e,M,(Wd,MH)); w=np.where(G>0,w,(w>0)*1.); S=S*(1-w[...,None])+c*w[...,None]; m=m*(1-w)+q*w; G=np.maximum(G,w)
    for y in range(300 if V else MY(560)-int(60*MK)):                                                                            # corners no frame ever saw: carry the nearest rock across
        k=np.where(G[y]>0)[0]
        if len(k): S[y,:k[0]]=S[y,k[0]+2]; S[y,k[-1]+1:]=S[y,k[-1]-2]; m[y,:k[0]]=m[y,k[0]+2]; m[y,k[-1]+1:]=m[y,k[-1]-2]
    t=np.clip((np.arange(MH)-20*MK)/12,0,1)[:,None]; c=np.pad(F[5],((0,0),(XL,XR),(0,0)),mode='reflect'); S=S*t[...,None]+c*(1-t[...,None]); m=np.maximum(m,1-t); return F,S.astype(np.float32),m.astype(np.float32)
def micro(t):
    from scipy.interpolate import PchipInterpolator as Pi
    F,S,m=C('rk',rock); dy=float(Pi(_K['t'],_K['dy'])(t))*MK; dx=float(Pi(_K['t'],_K['dx'])(t))*MK; j=max(i for i,q in enumerate(_K['t'][:-1]) if q<=t); u=sm((t-_K['t'][j])/(_K['t'][j+1]-_K['t'][j])); A,B=F[_K['f'][j]],F[_K['f'][j+1]]
    y=np.arange(MH)[:,None,None]; k=np.clip((y-MY(578))/6,0,1); pl=F[9]*(1-k)+(A*(1-u)+B*u)*k                          # below the film's face: dent, shadow and flakes as rendered
    T_=np.float32([[1,0,dx-XL],[0,1,dy]]); s_=cv2.warpAffine(S,T_,(MW,MH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT); q=cv2.warpAffine(m,T_,(MW,MH),borderMode=cv2.BORDER_CONSTANT,borderValue=0)[...,None]
    o=pl*(1-q)+s_*q; v=float(np.clip(1-abs(dy)/3.5,0,1))
    if v>.01: o=o*(1-v)+F[5]*v                                                                                          # touching: the frame exactly as rendered
    return big(np.clip(o,0,1).astype(np.float32))
def big(a):
    h,w=a.shape[:2]; z=max(W/w,H/h); a=cv2.resize(a,(int(round(w*z)),int(round(h*z))),interpolation=cv2.INTER_CUBIC); y=(a.shape[0]-H)//2; x=(a.shape[1]-W)//2; return np.clip(a[y:y+H,x:x+W],0,1).astype(np.float32)
def side(a,cy):
    """wide frame from a tall plate at the same sharpness: the surface simply continues left and right"""
    if V: return big(a)
    h,w=a.shape[:2]; a=cv2.resize(a,(1080*W//1920,int(round(h*1080*W/1920/w))),interpolation=cv2.INTER_CUBIC); a=np.concatenate([a[:,::-1],a,a[:,::-1]],1); x=(a.shape[1]-W)//2; y=int(np.clip(a.shape[0]*cy[0]-H*cy[1],0,a.shape[0]-H)); return np.clip(a[y:y+H,x:x+W],0,1).astype(np.float32)
def bigA(a):
    h,w=a.shape[:2]; z=max(W/w,H/h); a=cv2.resize(a,(int(round(w*z)),int(round(h*z))),interpolation=cv2.INTER_LINEAR); y=(a.shape[0]-H)//2; x=(a.shape[1]-W)//2; return a[y:y+H,x:x+W]
def lens():
    """the tyre shot's camera, so the wheel can be turned and the road rolled by exact geometry instead of guesswork"""
    c=np.array([.03,-1.30,.135]); l=np.array([0,-.30,.235 if V else .205])-c; l/=np.linalg.norm(l); r=np.cross(l,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,l); f=42/36*H if V else 52/36*W
    d=l[None,None]*f+r[None,None]*(XX-W/2+.5)[...,None]-u[None,None]*(YY-H/2+.5)[...,None]; return c,l,r,u,f,d
def tread():
    """where each pixel meets the cylinder of the tread (radius .505, axle along X): x, angle, and how much it is rubber"""
    c,l,r,u,f,d=C('ln',lens); R=.505; oy,oz=c[1],c[2]-R; A=d[...,1]**2+d[...,2]**2; B=oy*d[...,1]+oz*d[...,2]; D=B*B-A*(oy*oy+oz*oz-R*R); hit=D>0; t=(-B-np.sqrt(np.maximum(D,0)))/A; x=c[0]+t*d[...,0]; th=np.arctan2(oz+t*d[...,2],oy+t*d[...,1])
    ph=np.where(th<0,th+math.pi,0); m=hit*np.clip((np.abs(x)-.022-.050*np.clip((ph-.95)/.40,0,1))/.012,0,1)*np.clip((.60-np.abs(x))/.02,0,1)*np.clip((oz+t*d[...,2]+.4995)/.012,0,1); return x.astype(np.float32),th.astype(np.float32),cv2.GaussianBlur(m.astype(np.float32),(0,0),2*U)
def turn(I,a):
    """the picture as it was when the wheel stood a radians further back"""
    c,l,r,u,f,_=C('ln',lens); x,th,m=C('td',tread); q=th+a; R=.505; P=(x-c[0],R*np.cos(q)-c[1],R+R*np.sin(q)-c[2]); z=sum(P[i]*l[i] for i in range(3)); X=sum(P[i]*r[i] for i in range(3))/z*f+W/2-.5; Y=-sum(P[i]*u[i] for i in range(3))/z*f+H/2-.5
    return cv2.remap(I,(XX+(X-XX)*(m>0)).astype(np.float32),(YY+(Y-YY)*(m>0)).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
def grit():
    """asphalt, 2 m by 2 m at 1 mm, at three distances' worth of softness"""
    from scipy.ndimage import gaussian_filter as gf; g=np.random.default_rng(4); o=0
    for sg,k in((1.6,.55),(3.6,1.),(9.,.55)): n=gf(g.normal(0,1,(2048,2048)).astype(np.float32),sg,mode='wrap'); o=o+n/n.std()*k
    o=o/o.std(); return [gf(o,(sy,sx),mode='wrap') for sx,sy in((3.2,3.2),(1.6,3.2),(1.,5.5))]
def tarmac(x,t):
    """the lorry is moving, so the road is: its light and shadow stay, its stones come towards you"""
    c,l,r,u,f,d=C('ln',lens); G=C('gr',grit); k=np.where(d[...,2]<-1e-3,-c[2]/np.minimum(d[...,2],-1e-3),9); gx=c[0]+k*d[...,0]; gy=k*d[...,1]
    if 'rm' not in _c: _c['rm']=cv2.GaussianBlur(np.clip((YY/H-(.752 if V else .80))/.012,0,1)*(d[...,2]<0).astype(np.float32),(0,0),2*U)[...,None]
    s=.505*math.radians(6.5)*9*t/3.55; mx=((gx*1000)%2048).astype(np.float32); my=((-(gy+s)*1000)%2048).astype(np.float32); T=[cv2.remap(q,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP) for q in G]; w=np.clip((gy-.45)/.35,0,1); n=np.where(w<.5,T[0]*(1-w*2)+T[1]*w*2,T[1]*(2-w*2)+T[2]*(w*2-1))[...,None]
    j=max(1,int(9*U)); lo=cv2.resize(cv2.medianBlur((np.clip(cv2.resize(x,(W//4,H//4),interpolation=cv2.INTER_AREA),0,1)*255).astype(np.uint8),j*2+1).astype(np.float32)/255,(W,H),interpolation=cv2.INTER_CUBIC); lo=cv2.GaussianBlur(lo,(0,0),2.5*U)
    return x*(1-_c['rm'])+np.clip(lo*(1+.30*n),0,1.2)*_c['rm']
def tyre(t):
    k=min(8.999,t/3.55*9); i=int(k); k-=i; A,B=[C(('t',j),lambda j=j:big(png(f'tyre{HN}_%02d'%j,f'tyre{HN}_00'))) for j in(i,i+1)]; e=math.radians(6.5); o=turn(A,e*k)*(1-k)+turn(B,-e*(1-k))*k; o=tarmac(o,t)
    q=png(f'tstone{HN}_%03d'%min(106,int(round(t*30))),f'tstone{HN}_000'); q=bigA(np.dstack([q[...,:3]*q[...,3:],q[...,3]])); return np.clip(o*(1-q[...,3:])+q[...,:3]*(1.12+.9*(1-sm(t/1.1))),0,1).astype(np.float32)      # the stone, solid, from its own layer
def after(t): return flight(t,lerp(2.55,3.5,sm(t/2.6)),60+t*17,0,.62,0,-5,1,.35)
NUM=[(4.35,6.6,'٤٠','متر','40 metres'),(7.05,9.6,'٢٢','متر','22 metres'),(10.05,12.8,'١٠','متر','10 metres'),(13.25,16.2,'٣','متر','3 metres'),(16.55,20.3,'٣٠','سم','30 cm'),(20.6,23.2,'٣','سم','3 cm')]
CAP=[(-.3,3.45,'طريق السخنة. ورا نقل','The Sokhna road. Stuck behind a lorry'),(4.6,6.45,'شُفتها','You’ve seen it'),(7.35,9.45,'فرملت… كأنها هتاخد بالها','You brake. As if the stone will notice'),(10.35,12.65,'وطّيت راسك… كأنها جاية عليك إنت','You duck. As if it’s coming for you'),(13.55,16.1,'غمّضت عين… والتانية بتتفرج','You shut one eye. The other one watches'),(17.0,18.7,'يا ساتر','Oh God'),(28.75,30.4,'افتح عينك','You can open your eyes')]
CLEAN=bool(os.environ.get('CLEAN'))
def num(x,t):
    for a,b,n,u,e in NUM:
        k=win(t,a,b,.10,.12)
        if k>0:
            y=H*(.165 if V else .17); s=1+.10*math.exp(-(t-a)/.09); N=txt(n,ARB,int((250 if V else 190)*s)); x=put(x,N,INK,W*.5,y,k,.45); x=put(x,txt(u,ARB,74 if V else 60),np.array([1.,.80,.46],np.float32),W*.5,y+(158 if V else 125),k,.45); x=put(x,txt(e,IM,30),INK*.85,W*.5,y+(232 if V else 185),k*.9,.45)
    return x
def gauge(x,t):
    """a bracket on the film itself: 0.27 mm"""
    k=win(t,25.85,28.3,.18,.2)
    if k<=0: return x
    y0,y1=C('mk',lambda:marks()); X=W*(.150 if V else .33); c=np.array([1.,.80,.46],np.float32); m=np.zeros((H,W),np.float32); w=int(4*U)
    for a,b in(((X-34*U,y0),(X+34*U,y0)),((X-34*U,y1),(X+34*U,y1)),((X,y0-70*U),(X,y0)),((X,y1),(X,y1+70*U))): cv2.line(m,(int(a[0]*8),int(a[1]*8)),(int(b[0]*8),int(b[1]*8)),1.,w,cv2.LINE_AA,3)
    x=x*(1-m[...,None]*k)+c*m[...,None]*k; Y=H*(.70 if V else .775); x=put(x,txt('٠٫٢٧ ملّي',ARB,int((170 if V else 116)*(1+.08*math.exp(-(t-25.85)/.1)))),INK,W/2,Y,k,.5); x=put(x,txt('0.27 mm. This is where it stops',IM,32),INK*.85,W/2,Y+(168 if V else 112),k,.5); return put(x,txt('TAKAI STEEL، سُمك الفيلم ٢٧٠ ميكرون. صورة توضيحية بالكمبيوتر',AR,28),INK*.72,W/2,Y+(226 if V else 176),k*.9,.5)
def marks():
    ppm=W/(4.4 if V else 6.4); e=math.atan2(2.6-.62,26.4); cy=H/2; f=lambda h:cy-(h-.62)*math.cos(e)*ppm-.0; return f(.27+.0),f(-.02)          # front edge of the film, top and bottom
def draw(t):
    if t>=E0: return takai_end(t-E0,'آخر ٠٫٢٧ ملّي… علينا','The last 0.27 mm is on us')
    if t<3.55: x=tyre(t);  x=np.clip((x-.4)*1.08+.42,0,1.2)
    elif t<4.2:                                                    # it lets go
        u=(t-3.55)/.65; x=flight(t,lerp(47,40,u),t*3,2+u*9,1.4*(1-u),lerp(.36,.52,eo(u)),lerp(.80,.56,eo(u)),lerp(60,215,eo(u)),lerp(1.,3.2,u)); x=x*(1+.8*math.exp(-(t-3.55)/.05))
    elif t<BE:
        d,bl,i,q=where(t); run=C('r0',lambda:0)+(40-d)*1.0; x=flight(t,d,run+t*.12,11+t*1.25+(40-d)*.9,.05+bl,.52+.012*math.sin(t*1.1),.56+.010*math.sin(t*.9),[215,235,255,290][i]+8*q,[3.2,2.6,2.0,1.2][i]+1.6*bl)
        if bl>.1: M=np.float32([[1,0,0],[0,1,0]]); k=bl*.035; y=0; 
        if bl>.1:
            for j in range(6): z=1+k*j/5; y=y+cv2.warpAffine(x,np.float32([[z,0,W/2*(1-z)],[0,z,H*.5*(1-z)]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
            x=y/6
    elif t<20.5: x=fall(t)
    elif t<23.4: x=near(t)
    elif t<28.5: x=micro(t); x=np.clip(x*1.08,0,1); q=YY/H; x=x*(1-.45*np.clip((q-.64)/.27,0,1)-(.52*np.clip((q-.917)/.010,0,1) if V else 0))[...,None]      # under the steel: the dark inside of the door
    else: x=after(t-28.5); o=sm((t-28.5)/.42); lid=np.clip((o*.62*H-np.abs(YY-H*.5)+30*U)/(60*U),0,1)[...,None]; x=x*lid
    if 3.55<=t<28.5: x=x*(1-.30*np.clip(1-YY/(H*.34),0,1)[...,None]**.8*(t<23.4))
    if CLEAN: return x*(1-sm((t-E0+.35)/.35))
    x=num(x,t); x=gauge(x,t); k=max(win(t,a,b+.25,.14,.2) for a,b,*_ in CAP); x=x*(1-.46*k*np.exp(-((YY/H-.825)/.075)**2)[...,None]); x=spoken(x,t,CAP,cy=H*.81 if V else H*.83,size=80,sh=.7); return x*(1-sm((t-E0+.35)/.35))
def sound(m):
    e=lambda a,b,x:x
    m.add(0,'1627',.55,dur=3.7,a=.1,b=.12); m.add(0,noise(3.6,60,900,2),.16,a=.2,b=.05); m.add(.3,'400',.14,dur=2.6); m.add(3.52,'2183',.10,rate=1.9); m.add(3.55,sub(150,38,1.1),.75); m.add(3.55,'2607',.20,rate=.7,dur=1.2)
    for a,d in B[1:]: m.add(a-.55,'2607',.30,rate=1.05,dur=.9); m.add(a-.02,sub(95,42,.5),.45)
    m.add(BE-.4,'2607',.34,rate=.9,dur=1.1); m.add(BE,sub(95,40,.6),.5); m.add(20.5,sub(90,40,.5),.4); m.add(23.4,sub(80,36,.8),.5)
    for i in range(int((25.6-4.4)/.5)):                             # your heart, faster as it gets nearer
        pass
    t=4.5
    while t<25.6: u=(t-4.5)/21.; m.add(t,sub(74,44,.16),.42+.22*u,peak=False); m.add(t+.17,sub(64,40,.13),.26+.16*u,peak=False); t+=lerp(1.02,.52,u)
    m.add(4.2,noise(19.2,160,900,7)*np.linspace(.25,1,int(19.2*SR))[:,None]**2,.10,a=.5,b=.1); n=int(9.*SR); w=np.linspace(0,1,n); y=np.sin(2*np.pi*np.cumsum(180+520*w**2)/SR)*w**1.6; m.add(16.5,np.stack([y,y],1),.045,b=.02)      # the air, thinner and thinner
    m.add(25.74,'2183',.42,rate=1.5); m.add(25.74,sub(210,70,.10),.6); m.add(27.75,'2607',.14,rate=1.5,dur=.6)
    m.add(28.5,'2658',.10,dur=2.4,a=.3,b=.4); m.add(28.5,'2464',.10,dur=2.2,a=.2,b=.4); m.add(E0,sub(62,40,1.5),.3)
    m.music('d516336',0,.40,((0,.0),(3.5,.0),(4.4,.5),(13,.7),(20,.9),(25.5,1.),(25.72,.0),(28.6,.0),(29.6,.0),(30.8,.0),(36,.0)))
    n=int(7.2*SR); w=np.arange(n)/SR; en=np.clip(w/1.6,0,1)**1.5*np.exp(-np.maximum(0,w-2.6)*.28); y=[sum(g*np.sin(2*np.pi*f*(1+d)*w+f)*(1+.12*np.sin(2*np.pi*.23*w+f)) for f,g in((146.83,.5),(220.,.34),(293.66,.26),(369.99,.20),(440.,.09))) for d in(-.0011,.0011)]
    m.add(29.0,(np.stack(y,1)*en[:,None]).astype(np.float32),.17,a=.05,b=.9)      # relief: one warm chord as the eye opens
if __name__=='__main__': mk('distance',draw,DUR,sound,-16,dict(vig=.22,hal=.09,grain=.012))
