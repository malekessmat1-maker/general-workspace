"""SUPAKOTO 2 'Dirt': through the owner's own eyes, on a photographed car. A mark. Please let it be dirt."""
from eng import *
DUR=32.6; E0=27.6
PH=cv2.imread('/home/user/supakoto/gallery/sk-197.webp')[...,::-1].astype(np.float32)/255; MX,MY=566.,1002.
def nz(n,s,seed): a=cv2.GaussianBlur(np.random.default_rng(seed).normal(0,1,(n,n)).astype(np.float32),(0,0),s); return (a-a.min())/(a.max()-a.min())
# ---- the mark: 1200 px of detail for 120 px of photograph
def mark():
    n=1200; r=np.random.default_rng(11); a=np.zeros((n,n),np.float32); n1,n2=nz(n,3.2,1),nz(n,26,2)
    def line(x0,y0,x1,y1,w,al,j=1.):
        u=np.linspace(0,1,120); p=np.stack([x0+(x1-x0)*u,y0+(y1-y0)*u-34*np.sin(u*2.9)+np.cumsum(r.normal(0,1.1*j,120))],1); k=.5+.5*np.convolve(r.random(120),np.ones(7)/7,'same')
        for i in range(119): b=np.zeros((1,1)); cv2.line(a,tuple(np.round(p[i]*8).astype(int)),tuple(np.round(p[i+1]*8).astype(int)),float(max(a[int(np.clip(p[i,1],0,n-1)),int(np.clip(p[i,0],0,n-1))],al*k[i]*sm(i/9)*sm((119-i)/22))),max(1,int(w*(.55+.6*math.sin(math.pi*u[i])))),cv2.LINE_AA,3)
    line(255,690,930,520,15,1.); line(330,726,820,590,6,.75); line(420,640,900,494,5,.6); line(300,668,560,610,4,.5); line(520,742,760,668,4,.45)
    a=cv2.GaussianBlur(a,(0,0),1.6)*np.clip((n1-.36)*7,.12,1); yy,xx=np.mgrid[0:n,0:n].astype(np.float32); d=((xx-590)*.97+(yy-612)*-.25)/330; e=((xx-590)*.25+(yy-612)*.97)/74
    s=np.exp(-(d**2+e**2)**1.4)*np.clip((n1*.6+n2*.6-.52)*4.2,0,1)*.46; return np.maximum(a,s),nz(n,34,7)*.75+nz(n,5,8)*.25
MK,HEAL=mark(); FL=np.random.default_rng(4).random((1500,1500)).astype(np.float32); FL=(FL**14)*1.0; FL=cv2.GaussianBlur(FL,(0,0),.8)*2.2; DROP=.65*nz(1200,1.3,21)+.35*nz(1200,40,22)-.5
#   time, look x, look y, photo px across the frame, roll
K=[(0,742,930,846,.012),(1.35,720,960,800,-.008),(1.75,716,962,792,-.004),(2.7,600,995,430,.012),(5.0,592,998,410,-.012),(5.9,572,1003,215,.03),(8.4,570,1003,205,.02),(10.2,570,1002,190,.012),(12.2,569,1002,184,-.02),(13.2,562,1003,150,-.055),(16.4,565,1002,143,-.045),(17.6,570,1002,205,0),(20.8,570,1002,196,.005),(21.7,574,1000,240,.0),(24.6,690,955,740,.0),(27.6,716,950,800,.0)]
def eye(t):
    for a,b in zip(K,K[1:]):
        if t<=b[0]: break
    u=sm((t-a[0])/(b[0]-a[0])); x,y,s,r=lerp(a[1],b[1],u),lerp(a[2],b[2],u),a[3]*(b[3]/a[3])**u,lerp(a[4],b[4],u); j=s/90; w=1.+1.6*win(t,-.5,1.5,.2,.3)
    return x+j*w*(.5*math.sin(t*2.1)+.3*math.sin(t*3.7+1)),y+j*w*(.6*math.sin(t*1.6+2)+.35*math.sin(t*4.3)+ (1.1*abs(math.sin(t*5.6)) if t<1.5 else 0)),s,r+.004*math.sin(t*1.2)
vo=Voice('dirt',[(1.75,.05,.62),(3.25,1.55,3.25),(5.95,4.22,5.5),(7.35,6.1,6.72),(10.35,6.7,8.05),(12.95,8.3,9.65),(14.6,9.8,11.45),(21.05,11.8,12.42),(21.75,12.42,13.95),(23.35,13.96,15.42)])
CAP=[(1.75,2.5,'إيه ده؟','What’s that?'),(3.25,4.9,'لأ لأ… دي وساخة','No, no… that’s dirt'),(5.95,7.1,'وساخة. آه','Dirt. Yeah'),(10.35,11.6,'وساخة ناشفة شوية','Slightly dried-on dirt'),(12.95,14.2,'يا رب وساخة','Please God, dirt'),(14.6,16.1,'يا رب… وساخة','Please… dirt'),(21.05,21.65,'إيه ده؟!','What’s this?!'),(22.4,23.25,'طلعت وساخة!','It was dirt!'),(23.35,24.7,'مش قلتلكم وساخة؟','Didn’t I tell you it was dirt?')]
WP=[(8.75,9.2,1),(9.25,9.62,-1),(9.66,10.08,1)]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); ED=np.clip((np.hypot((xx-W/2)/W,(yy-H*.5)/W)-.34)/.5,0,1)[...,None]
def draw(t):
    if t>=E0: return sk_end(t-E0,'خدش سطحي على الفيلم؟ اعتبره وساخة','A surface scratch on the film? Call it dirt.')
    cx,cy,sp,ro=eye(t); k=(W if V else H*1.05)/sp; c,s=k*math.cos(ro),k*math.sin(ro); oy=H*.47; M=np.float32([[c,-s,W/2-c*cx+s*cy],[s,c,oy-s*cx-c*cy]])
    x=cv2.warpAffine(PH,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    if k<2.6: x=cv2.addWeighted(x,1.25,cv2.GaussianBlur(x,(0,0),1.3),-.25,0)
    q=lambda a,n,span,X,Y,fl=1:cv2.warpAffine(a,np.float32([[c*span/n,-s*span/n,M[0,0]*(X-span/2)+M[0,1]*(Y-span/2)+M[0,2]],[s*span/n,c*span/n,M[1,0]*(X-span/2)+M[1,1]*(Y-span/2)+M[1,2]]]),(W,H),flags=cv2.INTER_AREA if fl==0 else cv2.INTER_LINEAR)
    near=sm((k-2.2)/2.5); tor=sm((t-12.2)/.12)*(1-sm((t-16.45)/.10)); sun=sm((t-17.3)/1.6); lum=x.mean(2,keepdims=True)
    if near>0: f=q(FL,1500,330,MX,MY)[...,None]; x=x*(1-.05*near)+f*near*(.045+.10*lum)          # metal flake, only ever seen this close
    X0,Y0=M[0,0]*MX+M[0,1]*MY+M[0,2],M[1,0]*MX+M[1,1]*MY+M[1,2]
    a=q(MK,1200,120,MX,MY); h=sm((t-18.1)/2.5)
    if h>0: hm=q(HEAL,1200,120,MX,MY); a=a*np.clip((hm-lerp(-.25,1.05,h))/.22+.0,0,1)
    a3=a[...,None]; x=x*(1-a3*.80)+a3*.80*np.array([.235,.195,.160],np.float32)*(.55+.7*lum)
    if near>0 or tor>0: g=cv2.Sobel(cv2.GaussianBlur(a,(0,0),1.0),cv2.CV_32F,0,1,ksize=3)[...,None]; x=x+np.clip(-g,0,1)*(.16*near+.55*tor)*np.array([1,.98,.94],np.float32)-np.clip(g,0,1)*.10*near
    fg=eo((t-7.45)/.55)*(1-.35*sm((t-8.4)/3)) if 7.4<t<10.6 else 0                       # breath on the paint
    if fg>0:
        rad=np.hypot((xx-X0)/(W*.44),(yy-Y0-20)/(W*.36)); m=np.clip(1.25*fg-rad**2*1.25,0,1); m=m*m*(3-2*m)*fg
        for wa,wb,dr in WP:
            if t>wa: u=sm((t-wa)/(wb-wa)); e=np.clip((dr*(lerp(-.15,1.15,u)*W-(xx if dr>0 else W-xx)*dr*dr))/90,0,1) if dr>0 else np.clip((lerp(-.15,1.15,u)*W-(W-xx))/90,0,1); band=np.clip(1-np.abs((yy-Y0-[0,60,-50][WP.index((wa,wb,dr))]-.12*(xx-X0))/230)**6,0,1); m=m*(1-e*band*.93)
        d=q(DROP,1200,150,MX,MY)[...,None]; m=m[...,None]; b=cv2.GaussianBlur(x,(0,0),11); x=x*(1-m*.93)+(b*.50+np.array([.45,.47,.50],np.float32)*(.74+.42*d*np.clip(1.15-rad[...,None],0,1)))*m*.93
    for i,(wa,wb,dr) in enumerate(WP):                                             # his sleeve, too close to the eye to be in focus
        if wa-.06<t<wb+.06:
            u=(t-wa+.06)/(wb-wa+.12); px=lerp(-.25,1.25,sm(u))*W; px=px if dr>0 else W-px; l=1-np.hypot((xx-px-.42*(yy-Y0))/(W*.50),np.clip(Y0-60-yy,0,None)/330); l=np.clip(l*1.7,0,1); l=(l*l*(3-2*l))[...,None]; sd=np.clip(1-np.abs(xx-px-.42*(yy-Y0)+90)/420,0,1)[...,None]; tex=.045+.085*sd; x=x*(1-l)+l*tex*np.array([.75,.92,1.35],np.float32)
    if tor>0:                                                                      # the phone torch: judge, jury
        tx,ty=X0+W*(.20*math.sin((t-12.2)*.95)-.10),Y0-H*.045+H*.05*math.sin((t-12)*1.4); r=np.hypot(xx-tx,yy-ty)/W; hot=np.exp(-(r/.050)**2)*.95+np.exp(-(r/.125)**2)*.34+np.exp(-(r/.30)**2)*.26+.10*np.exp(-np.abs(yy-ty-.18*(xx-tx))/7)*np.exp(-np.abs(xx-tx)/(W*.24)); amb=.14+.86*np.exp(-(r/.50)**2)*.55; L=(x*amb[...,None]*np.array([.94,.98,1.06],np.float32)+hot[...,None]*np.array([.93,.97,1.0],np.float32)*(1-a3*.75)); x=x*(1-tor)+L*tor
    if sun>0:
        sw=lerp(-.7,.42,sm((t-17.2)/3.4)); bd=((xx-W/2)*.86+(yy-H/2)*.5)/W-sw; w=np.exp(-(bd/.30)**2)*.42*(1-.75*sm((t-21)/2)); x=x*(1+(np.array([.24,.10,-.10],np.float32))*sun)+w[...,None]*np.array([1.,.78,.46],np.float32)*sun*(.35+.9*lum)
    if near>.2: x=x*(1-ED*near)+cv2.GaussianBlur(x,(0,0),9)*ED*near
    v=yy[...,None]/H; x=x*(1-.75*np.clip((v-.80)/.2,0,1)*(1-near*.4))*(1-.6*np.clip((.10-v)/.1,0,1))
    x0=x; x=x*(1-.38*win(t,17.8,20.6,.4,.4)*np.exp(-((v-.13)/.07)**2)); k2=max([win(t,a_,b_+.25,.2,.25) for a_,b_,*_ in CAP]+[win(t,25.05,27.5,.3,.2)]); x=x0 if os.environ.get('CLEAN') else x*(1-.40*k2*np.exp(-((v-.80)/.075)**2))
    if not os.environ.get('CLEAN'):
        x=spoken(x,t,CAP,cy=H*.79 if V else H*.84,size=78,sh=.75); x=put(x,txt('بعد شوية شمس',AR,46),INK,W/2,H*.12,win(t,17.8,20.6,.4,.4),.7); x=put(x,txt('After a little sun',IM,27),INK*.85,W/2,H*.12+48,win(t,17.9,20.6,.4,.4),.7)
        x=put(x,txt('ماكانتش وساخة',ARB,104),INK,W/2,H*.785 if V else H*.8,win(t,25.05,27.6,.25,.2),.8); x=put(x,txt('It wasn’t dirt',IM,32),INK*.88,W/2,(H*.785 if V else H*.8)+96,win(t,25.3,27.6,.25,.2),.8)
    return x*(1-sm((t-E0+.35)/.35))*sm(t/.25)
def sound(m):
    vo.lay(m,1.0); m.add(0,'2678',.07,dur=E0+.5,a=.3,b=.8,hi=2200)
    for i,t in enumerate((.12,.62,1.12)): m.add(t,sub(105,58,.10),.34); m.add(t+.01,noise(.07,500,3200,i)*np.linspace(1,0,int(.07*SR))[:,None]**2,.12)
    m.add(.2,'1558',.16,dur=1.2)
    m.add(7.35,noise(.9,350,2600,5)*np.hanning(int(.9*SR))[:,None],.20)
    for i,(a,b,_) in enumerate(WP): n=int((b-a)*SR); m.add(a,noise(b-a,700,3800,9+i)[:n]*np.hanning(n)[:,None],.20,pan=.35*(1 if i%2 else -1)); m.add(a,'3087',.14,dur=b-a+.1)
    m.add(12.18,'2585',.45); m.add(16.45,'2585',.35,rate=.85)
    for i,t in enumerate(np.arange(12.6,16.5,.72)): m.add(t,'490',.26+.05*i,dur=.7,hi=240)
    m.add(17.0,'2464',.16,dur=10.4,a=1.5,b=1.); m.add(18.2,'871',.055,lo=1500,dur=2.2); m.add(25.0,sub(84,44,.8),.5); m.add(E0,sub(66,42,1.4),.3)
    m.music('z636238',0,.36,((0,.0),(1.6,.0),(3.2,.55),(7.2,.55),(10.3,.5),(12.1,.45),(12.2,0),(17.2,0),(18.6,.5),(21.,.55),(21.6,.95),(24.8,.95),(25.0,.0),(26.6,.0),(27.6,.9),(32,.6)))
    for t,a,b in vo.s: m.dip(t,t+b-a,.6)
if __name__=='__main__': mk('dirt',draw,DUR,sound,-16)
