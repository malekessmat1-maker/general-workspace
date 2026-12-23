"""SUPAKOTO 1 'He asks about the car': one street, six phone calls, one real question."""
from eng import *
from scipy.signal import resample_poly
DUR=49.0; E0=44.4; F='askbg'
# (start, end, picture, take start, take end, date line)
SC=[(0.,6.2,'a','أول يوم'),(6.2,11.8,'b','أغسطس'),(11.8,17.4,'c','يناير'),(17.4,24.8,'d','ليلة خميس'),(24.8,30.2,'e','خماسين'),(30.2,44.6,'f','بعد كام سنة')]
vo=Voice('father',[(1.3,.38,1.72),(3.0,1.8,2.95),(7.0,4.42,5.68),(8.6,5.72,6.9),(12.7,7.95,9.5),(14.6,9.5,10.4),(18.2,11.72,12.3),(19.9,12.3,13.62),(21.6,13.66,14.99),(23.0,15.0,16.8),(25.7,17.48,18.82),(27.7,18.85,19.75),(31.4,20.7,22.8),(35.0,23.26,24.3),(37.0,24.37,25.2)])
CAP=[(-.3,.95,'بابا بيتصل…','Dad is calling…'),(1.3,2.7,'ألو؟ إيه يا حبيبي','Hello? Hi, habibi'),(3.0,4.3,'العربية عاملة إيه؟','How’s the car?'),(7.0,8.3,'ماتركنهاش في الشمس','Don’t park it in the sun'),(8.6,9.9,'الشمس بتبوّظ','The sun ruins things'),(12.7,14.3,'الدنيا بتمطّر عندك؟','Is it raining there?'),(14.6,15.7,'سوق على مهلك','Drive slowly'),(18.2,19.0,'وصلت؟','Did you get home?'),(19.9,21.2,'طب الحمد لله','Thank God'),(21.6,22.9,'لأ، أنا صاحي','No, I was awake'),(23.0,24.6,'كنت بطّمن على العربية','Just checking on the car'),(25.7,27.1,'غسلت العربية؟','Did you wash the car?'),(27.7,28.8,'كلت؟','Did you eat?'),(31.4,33.6,'العربية كويسة؟','Is the car okay?'),(35.0,36.2,'طب وإنت؟','And you?'),(37.0,38.2,'إنت كويس؟','Are you okay?')]
_c={}
def clip(k):
    if k not in _c: _c[k]=Clip(F,k)
    return _c[k]
rng=np.random.default_rng(5); RN=rng.random((420,4)); DU=[cv2.resize(cv2.GaussianBlur(np.random.default_rng(i).random((90,60)).astype(np.float32),(0,0),s),(W*2,H)) for i,s in((1,3),(2,7))]
def pic(k,t,u):
    if k=='f':
        a=clip('f')(u%4.9); q=sm((t-39.2)/.25)*(1-.55*win(t,39.32,39.42,.03,.05))
        if q>0: a=a*(1-q)+clip('g')(u%4.9)*q
        x=a
    elif k=='c': x=clip('c')(0)
    else: x=clip(k)(u*4.95/6.2 if k in'abe' else u%4.9)
    if k=='c':
        b=np.zeros((H,W),np.float32)
        for a0,b0,v,z in RN:
            L=int(40+90*z); y=int(((b0+u*(2.2+1.4*z))%1.15-.1)*H); X=int(a0*W*1.1-.05*y); cv2.line(b,(X,y),(X-int(L*.07),y+L),float(.10+.22*z*v),1+(z>.8),cv2.LINE_AA)
        for i in range(60): q=(u*2.2+RN[i,0]*7)%1; y=int(H*(.83+.16*RN[i,1])); cv2.ellipse(b,(int(RN[i,2]*W),y),(int(4+22*q),int(1+5*q)),0,0,360,.22*(1-q),1,cv2.LINE_AA)
        x=x+b[...,None]*np.array([.8,.9,1.],np.float32); x=x*.93+np.array([.045,.055,.07],np.float32)*.8
    if k=='e':
        s=(np.roll(DU[0],-int(u*420),1)[:,:W]*.5+np.roll(DU[1],-int(u*230),1)[:,:W]*.5); s=np.clip((s-.42)*4,0,1)[...,None]; x=x*(1-.20-.20*s)+np.array([.80,.56,.32],np.float32)*(.20+.20*s)*.72
    return x
# ---- the car: a real photographed Corolla, relit for each moment of the street
CW,GX,GYY=945,540,1692
def _car():
    a=cv2.imread('/home/user/nine/cars/corolla.png',-1).astype(np.float32)/255; ys,xs=np.where(a[...,3]>.5); k=CW/(xs.max()-xs.min()); M=np.float32([[k,0,GX-k*(xs.max()+xs.min())/2],[0,k,GYY-k*ys.max()]])
    g=np.zeros(a.shape[:2],np.float32)
    for p in ([(355,604),(512,532),(512,606)],[(405,598),(415,552),(515,506),(708,494),(728,610),(405,602)],[(765,494),(890,498),(1010,545),(1082,592),(1100,622),(775,620)]): cv2.fillPoly(g,[np.array(p,np.int32)],1,cv2.LINE_AA)
    f=lambda z:cv2.warpAffine(z,M,(1080,1920),flags=cv2.INTER_AREA); A=f(a[...,3])[...,None]; C=f(a[...,:3][...,::-1]*a[...,3:]); return np.where(A>.01,C/np.maximum(A,.01),0),A,f(cv2.GaussianBlur(g,(0,0),1.2))[...,None]
CAR,CA,GL=_car(); yy=np.arange(1920,dtype=np.float32)[:,None,None]; xx=np.arange(1080,dtype=np.float32)[None,:,None]
#        car gain                 lift from above        glass
LT={'a':((1.02,.97,.90),(.10,.09,.07),.62),'b':((1.18,1.08,.92),(.16,.14,.10),.55),'c':((.50,.57,.66),(.05,.06,.075),.34),'d':((.20,.22,.31),(.05,.035,.02),.10),'e':((.92,.72,.46),(.10,.07,.03),.45),'f':((.30,.29,.34),(.10,.065,.035),.13)}
def addcar(x,k):
    g,l,q=LT['f' if k=='g' else k]; g=np.array(g,np.float32); l=np.array(l,np.float32); lum=CAR.mean(2,keepdims=True); c=CAR*g
    top=np.clip((1560-yy)/170,0,1); c=c+l*top*(.35+lum)
    if k in 'dfg': lamp=np.exp(-((xx-860)/330)**2)*np.clip((1640-yy)/200,0,1); c=c*(1+lamp*np.array([1.5,1.0,.45],np.float32))
    if k=='c':                                        # rain light is blue, but red paint must stay red, not turn plum
        rd=np.clip((c[...,0:1]/(c[...,1:2]+.02)-1.35)/.5,0,1); c=np.dstack([c[...,0:1]*1.06,c[...,1:2],c[...,2:3]*(1-rd)+np.minimum(c[...,2:3],c[...,1:2]*.92)*rd]); c=c+np.clip(lum-.55,0,1)*np.array([.10,.13,.16],np.float32)
    if k=='e': c=c*.84+np.array([.56,.42,.26],np.float32)*(.10+.12*top)
    c=c*(1-GL)+GL*(lum**1.25*q*np.array([.92,.97,1.],np.float32)*(.35+.65*lum))
    sh=np.exp(-((yy-(GYY-6))/13)**2)*np.clip((GX+CW*.47-np.abs(xx-GX)-GX+0)/40,0,1); x=x*(1-.62*sh)
    for wx in(GX-CW*.295,GX+CW*.352): x=x*(1-.75*np.exp(-((xx-wx)/62)**2-((yy-GYY)/9)**2))
    if k=='c':                                        # wet asphalt gives the car back, broken up
        r=np.zeros_like(c); n=150; r[GYY-4:GYY-4+n]=c[GYY-4-n:GYY-4][::-1]*CA[GYY-4-n:GYY-4][::-1]; r=cv2.GaussianBlur(r,(0,0),5); ra=np.zeros((1920,1080,1),np.float32); ra[GYY-4:GYY-4+n]=np.linspace(.5,0,n)[:,None,None]; x=x*(1-ra*.4)+r*ra*.8
    return x*(1-CA)+c*CA
if not V:                                             # widescreen: the same relit car, at the size and place the wide camera in scenes/wide.py sees it
    _a0=addcar; _ma={}; HM=np.float32([[.86,0,W/2-540*.86],[0,.86,-490*.86]])
    def addcar(x,k):
        if k not in _ma: z=np.zeros((1920,1080,3),np.float32); A=_a0(z,k); f=lambda q,v:cv2.warpAffine(q,HM,(W,H),flags=cv2.INTER_AREA,borderValue=(v,)*3); _ma[k]=(f(_a0(z+1,k)-A,1.),f(A,0.))
        return x*_ma[k][0]+_ma[k][1]
CY=.535 if V else .43
_p={}
_o=pic
def pic(k,t,u): return _o(k,t,u)
def clip(k):                                          # every street frame gets the real car before weather goes on top
    if k not in _c:
        q=Clip(F,k); _c[k]=lambda u,q=q,k=k: addcar(q(u),k)
    return _c[k]
_s={}
def scene(t):
    for i,(a,b,k,_) in enumerate(SC):
        if a<=t<b or i==len(SC)-1:
            x=pic(k,t,t-a); r=(t-a)/.7
            if i and r<1: x=lerp(pic(SC[i-1][2],t,t-SC[i-1][0]),x,sm(r))
            return x,i
def draw(t):
    if t>=E0+.6: return sk_end(t-E0-.6,'العربية علينا. كلّم أبوك.','We’ll look after the car. Call your dad.')
    x,i=scene(t); z=1.0+.075*(t/E0); M=np.float32([[z,0,W/2-W*.50*z],[0,z,H*.62-H*.62*z]]); x=cv2.warpAffine(x,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    if 'g' not in _s: v=np.linspace(0,1,H,dtype=np.float32)[:,None,None]; _s['g']=np.exp(-((v-CY-.01)/(.075 if V else .09))**2); _s['t']=np.clip((.2-v)/.2,0,1)
    k=max([win(t,a,b+.25,.2,.25) for a,b,_,_ in CAP]+[win(t,40.4,44.3,.4,.3)]); x=x if os.environ.get('CLEAN') else x*(1-.42*k*_s['g'])*(1-.45*_s['t'])
    if not os.environ.get('CLEAN'):
        a,b,_,d=SC[i]; x=put(x,txt(d,AR,38),INK*.92,W/2,H*.085 if V else H*.10,win(t,a+.35,min(b,a+3.6),.4,.4),.7)
        x=spoken(x,t,CAP,cy=H*CY,size=74,sh=.75)
        x=put(x,txt('عمره ما كان بيسأل على العربية',ARB,fit('عمره ما كان بيسأل على العربية',ARB,68,W*.88)),INK,W/2,H*CY,win(t,40.4,42.3,.35,.2),.8); x=put(x,txt('He was never asking about the car',IM,30),INK*.85,W/2,H*CY+68,win(t,40.5,42.3,.35,.2),.8)
        x=put(x,txt('كان بيسأل عليك',ARB,86),INK,W/2,H*CY,win(t,42.5,44.6,.3,.3),.8); x=put(x,txt('He was asking about you',IM,30),INK*.85,W/2,H*CY+80,win(t,42.6,44.6,.3,.3),.8)
    return x*(1-sm((t-E0)/.55))
def phone(y,lo=320,hi=3300,k=1.):
    p=norm(np.tanh(bp(y,lo,hi)*3.2),.8); y=norm(y,.8); return p*k+y*(1-k)
def sound(m):
    n=len(vo.s)
    m.add(0,'1357',.62,dur=1.05,a=.004,b=.08,hi=6500)                       # he calls: the ring is the first thing you hear
    for a,d,g in((6.25,.5,.34),(11.85,.5,.32),(17.5,.5,.26),(24.85,.5,.34),(30.35,.85,.40)): m.add(a,'1357',g,dur=d,a=.01,b=.12,hi=5200)      # and every call after it
    for a,g in((6.2,1),(11.8,1),(17.4,1),(24.8,1),(30.2,1)): m.add(a-.1,'2607',.10,rate=.7)
    m.add(0,'2464',.24,dur=6.6,a=.3,b=.8); m.add(6.0,'2932',.20,dur=6.0,a=.6,b=.6); m.add(6.2,'39',.16,dur=5.6,lo=2500,a=.4,b=.6); m.add(11.6,'1262',.42,dur=6.2,a=.5,b=.7); m.add(13.4,'2401',.18,dur=4)
    m.add(17.2,'1787',.22,dur=7.8,a=.5,b=.6); m.add(17.4,'2678',.12,dur=7.4,a=.6,b=.6,hi=1500); m.add(24.6,'2658',.45,dur=5.9,a=.5,b=.7); m.add(30.0,'1787',.13,dur=14.8,a=1,b=1.2); m.add(30.0,'2678',.07,dur=14.6,a=1,b=1,hi=1200)
    m.add(39.2,'2585',.40,wet=.25,rate=.9); m.add(E0+.5,sub(66,42,1.4),.25)
    m.b*=.68                      # the street stays behind him
    for j,(t,a,b) in enumerate(vo.s): 
        k=.92 if j<12 else (.80,.45,.12)[j-12]           # the phone filter falls away: by the last words he is in the room
        y=phone(load(VO+'father.mp3',max(0,a-.03),b-a+.14),k=k); y=even(y,-21.); say(m,t,y,.92,wet=0 if j<12 else .10)
    m.music('n504955',0,.42,((0,.0),(2,.35),(17,.55),(24,.6),(30,.45),(34,.3),(39.3,.3),(40.4,1.0),(48,1.0)))
    for t,a,b in vo.s: m.dip(t,t+b-a,.55)
if __name__=='__main__': mk('ask',draw,DUR,sound,-16)
