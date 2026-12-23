"""TAKAI 4 'Fabrika': a man writes a used-car advert and keeps deleting the euphemisms, until one word is enough."""
from eng import *
DUR=36.8; E0=31.9
BG=np.array([.957,.949,.929],np.float32); DK=np.array([.09,.09,.10],np.float32); GR=np.array([.56,.55,.53],np.float32); BL=np.array([.72,.14,.13],np.float32)
# ---- the photograph in the advert: a real car, with the source's own stickers cleaned off
def photo():
    a=cv2.imread('/home/user/supakoto/gallery/sk-131.webp').astype(np.float32)/255; c=cv2.imread('/home/user/nine/cars/corolla.png',-1).astype(np.float32)/255
    b=a.copy(); y0,y1=900,1052; row=cv2.GaussianBlur(a[y0:y1,660:1130].mean(1,keepdims=True),(1,31),0); n=np.random.default_rng(1).normal(0,.012,(y1-y0,620,1)).astype(np.float32)   # the clean asphalt between the wheels, row by row
    k=np.zeros(a.shape[:2],np.float32); k[y0+8:y1-8,34:596]=1; k=cv2.GaussianBlur(k,(0,0),5)[y0:y1,:620,None]; b[y0:y1,:620]=b[y0:y1,:620]*(1-k)+(row+cv2.GaussianBlur(n,(0,0),1.1)[...,None])*k
    s=np.zeros(a.shape[:2],np.float32)
    for x,y in((337,983),(1325,960)): cv2.ellipse(s,(x,y),(120,13),0,0,360,1,-1)
    b=b*(1-.55*cv2.GaussianBlur(s,(0,0),9)[...,None]); A=c[...,3:]; return (b*(1-A)+c[...,:3]*A)[...,::-1].copy(),A[...,0].copy()
PH,PA=photo(); PX,PY,PW,PHH=(0,150,1080,770) if V else (0,0,1010,1080)
# where the eye is on the photo: time, centre x, centre y (photo px), pixels of photo across the panel
K=[(0,800,692,1440),(.5,800,692,1440),(2.3,690,770,560),(4.4,690,770,540),(7.4,672,775,330),(8.1,672,775,322),(9.4,760,720,900),(12.4,740,715,860),(13.6,800,660,1420),(16.8,800,660,1400),(18.6,690,760,620),(20.0,690,760,590),(24.1,800,690,1290),(26.5,800,690,1240),(31.9,800,690,1200)]
if not V: K=[(a,b,max(c,140+.535*min(d,1130)),min(d,1130)) for a,b,c,d in K]        # the wide panel is tall: stay below the shop sign
def eye(t):
    for a,b in zip(K,K[1:]):
        if t<=b[0]: u=sm((t-a[0])/(b[0]-a[0])); return lerp(a[1],b[1],u)+2.2*math.sin(t*.9),lerp(a[2],b[2],u)+1.6*math.sin(t*1.3),a[3]*(b[3]/a[3])**u
    return K[-1][1:]
R_=np.random.default_rng(8)
def scr(n,x0,y0,x1,y1,w,a):
    u=np.linspace(0,1,n); return np.stack([x0+(x1-x0)*u,y0+(y1-y0)*u+np.cumsum(R_.normal(0,.16,n))+4*np.sin(u*2.6)],1),w,a,.45+.55*np.convolve(R_.random(n),np.ones(5)/5,'same')
SC=[scr(90,566,792,790,752,1.5,.95),scr(60,604,799,742,772,.9,.62),scr(40,640,778,772,748,.7,.5),scr(26,592,806,668,792,.6,.45)]
def scratch(h,w,M):
    b=np.zeros((h,w),np.float32); k=M[0,0]
    for P,wd,a,al in SC:
        Q=(P@M[:,:2].T+M[:,2])*8
        for i in range(len(Q)-1): cv2.line(b,tuple(np.round(Q[i]).astype(int)),tuple(np.round(Q[i+1]).astype(int)),float(a*al[i]*sm(i/6)*sm((len(Q)-i)/9)),max(1,int(round(wd*k*.62))),cv2.LINE_AA,3)
    return cv2.GaussianBlur(b,(0,0),max(.45,.28*k))
P0,P1=18.95,23.7; FLN=cv2.GaussianBlur(np.random.default_rng(3).normal(0,.012,(PHH,PW)).astype(np.float32),(0,0),1.)[...,None]
def panel(t):
    cx,cy,sp=eye(t); k=PW/sp; M=np.float32([[k,0,PW/2-cx*k],[0,k,PHH/2-cy*k]]); a=cv2.warpAffine(PH,M,(PW,PHH),flags=cv2.INTER_CUBIC if k>1 else cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
    yb=int(PHH/2+(PH.shape[0]-cy)*k)-4
    if not V and yb<PHH-4: a[yb:]=cv2.GaussianBlur(a[yb-6:yb].mean(0,keepdims=True),(401,1),0)*np.linspace(1,.72,PHH-yb,dtype=np.float32)[:,None,None]+FLN[yb:PHH]
    if k>1: a=cv2.addWeighted(a,1.35,cv2.GaussianBlur(a,(0,0),1.1*k),-.35,0)
    m=cv2.warpAffine(PA,M,(PW,PHH),flags=cv2.INTER_LINEAR)[...,None]; g=a.mean(2,keepdims=True); old=a*.80+g*.13+.030; new=np.clip(a*1.10-.010,0,None); s=scratch(PHH,PW,M)[...,None]
    old=old*(1-s*.92)+np.array([.86,.80,.78],np.float32)*s*.92
    if t<P0: return a*(1-m)+old*m
    # the film comes off: a clear sheet rolling back over itself, taking the scratch with it
    yy,xx=np.mgrid[0:PHH,0:PW].astype(np.float32); c,z=math.cos(-.42),math.sin(-.42); S_=xx*c+yy*z; lo,hi=PHH*z,PW*c; u=(t-P0)/(P1-P0); u=.07*sm(u/.22) if u<.24 else .07+.93*sm((u-.24)/.76); p=lerp(lo-30,hi+330,u); d=S_-p
    un=np.clip(d/2+.5,0,1)[...,None]; x=a*(1-m)+(old*un+new*(1-un))*m; L=min(300.,(p-lo)*.9+20)
    r=52.; fl=((d>-6)&(d<L))[...,None]                       # the loose sheet lies over what is still covered
    mx=np.clip(xx+2*(p-S_)*c*-1,0,PW-1).astype(np.float32); my=np.clip(yy+2*(p-S_)*z*-1,0,PHH-1).astype(np.float32); ms=cv2.remap(s[...,0],mx,my,1)[...,None]
    q=np.clip(d/r,0,1); hl=np.exp(-((q-.20)/.10)**2)*.75+np.exp(-((q-.72)/.05)**2)*.35+.10+.10*np.exp(-((d-L*.6)/60)**2); hl=(hl*np.clip((L-d)/50,0,1)*np.clip((d+6)/6,0,1)*sm(L/90))[...,None]
    ed=np.exp(-((d-L*.97)/2.2)**2)[...,None]*.5*sm(L/120); sh=np.exp(-np.clip(d-L,0,None)/34)*np.where(d>L,1,0); x=x*(1-.38*sh[...,None]*sm(L/120)); x=x*(1-.10*fl)
    return x+hl*np.array([1.,.985,.96],np.float32)+ed+ms*fl*.80
# ---- the writing
STATE=[(0,'','')]; KEYS=[]
def ty(t,s,cps=.105,seed=0):
    r=np.random.default_rng(len(KEYS)+seed); cur=STATE[-1][1]
    for ch in s: cur+=ch; STATE.append((t,cur,ch)); KEYS.append((t,ch)); t+=cps*(.65+.7*r.random())*(1.5 if ch==' ' else 1)
    return t
def bk(t,n,cps=.06):
    cur=STATE[-1][1]
    for i in range(n): cur=cur[:-1]; STATE.append((t,cur,'<')); KEYS.append((t,'<')); t+=cps if i<4 else cps*.62
    return t
ty(.35,'خدش بسيط'); ty(2.7,' في الباب'); bk(4.4,9); ty(5.25,' لا يُذكر'); bk(8.0,17,.075)
ty(9.35,'رشة نضافة'); ty(11.35,' بس',.14); bk(12.5,12,.075)
ty(13.6,'استعمال دكتورة',.09); bk(16.0,14,.07)
ty(17.05,'الخدش في الفيلم بس',.085); bk(23.0,18,.05)      # the twist: it was never in the paint
ty(24.5,'فبريكة',.17); ty(26.0,'.')
EN={'خدش بسيط':'a small scratch','خدش بسيط في الباب':'a small scratch on the door','خدش بسيط لا يُذكر':'a small scratch, barely worth mentioning','رشة نضافة':'a touch of paint, for cleanliness','رشة نضافة بس':'a touch of paint, for cleanliness, that’s all','استعمال دكتورة':'one lady owner, a doctor','الخدش في الفيلم بس':'the scratch is only in the film','فبريكة':'factory paint','فبريكة.':'factory paint.'}
def rr(im,box,r,col): ImageDraw.Draw(im).rounded_rectangle(box,r,fill=tuple(int(c*255) for c in col))
ROWS=['ضصثقفغعهخحج','شسيبلاتنمكط','ئءؤرىةوزظد']; KM={}; KY=1262; KB=[]
def ui():
    im=Image.new('RGB',(W,H),tuple(int(c*255) for c in BG)); d=ImageDraw.Draw(im)
    if V:
        rr(im,(0,KY-34,W,H),0,(.835,.84,.855)); kh=126; g=12
        for r,row in enumerate(ROWS):
            n=11; kw=(W-2*14-(n-1)*g)/n; y=KY+r*(kh+18); off=0
            for i,c in enumerate(row): x1=W-14-off-i*(kw+g); KB.append((c,(x1-kw,y,x1,y+kh)))
            if r==2: KB.append(('<',(14,y,14+kw,y+kh)))
        y=KY+3*(kh+18); KB.append((' ',(250,y,W-250,y+kh))); KB.append(('.',(142,y,238,y+kh))); KB.append(('٣٢١',(W-238,y,W-14,y+kh))); KB.append(('،',(14,y,130,y+kh)))
        for c,b in KB: rr(im,(b[0],b[1]+3,b[2],b[3]+4),16,(.60,.61,.63)); rr(im,b,16,(1,1,1) if c not in('<','٣٢١') else (.70,.71,.735))
    return np.asarray(im,np.float32)/255
UI=ui()
for c,b in KB:
    cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2
    if c=='<': cv2.polylines(UI,[np.array([(cx-26,cy),(cx-10,cy-17),(cx+26,cy-17),(cx+26,cy+17),(cx-10,cy+17)],np.int32)],True,(.12,.12,.13),3,cv2.LINE_AA); cv2.line(UI,(int(cx),int(cy-7)),(int(cx+13),int(cy+7)),(.12,.12,.13),3,cv2.LINE_AA); cv2.line(UI,(int(cx+13),int(cy-7)),(int(cx),int(cy+7)),(.12,.12,.13),3,cv2.LINE_AA)
    else: UI=put(UI,txt({' ':'مسافة'}.get(c,c),AR,34 if len(c)>1 or c==' ' else 50),DK,cx,cy-4,1,0)
ALI={'ُ':'ئ','أ':'ا','آ':'ا','إ':'ا','ذ':'د'}; NOTE=[(28.5,'آخر كام؟','Final price?'),(29.3,'آخر كام؟','Final price?'),(30.0,'آخر كام يا ريّس؟','Final price, boss?')]
TX,TY,TS=(W-64,1040,104) if V else (W-70,430,92)
def draw(t):
    if t>=E0: return takai_end(t-E0,'فبريكة، من أول يوم','Factory paint, from day one.')
    x=UI.copy(); x[PY:PY+PHH,PX:PX+PW]=panel(t); L_=W/2 if V else PW+(W-PW)/2
    x=put(x,txt('إعلان جديد',ARB,44),DK,L_,86 if V else 96,1,0); pr=win(t,27.05,27.5,.06,.2); on=sm((t-26.0)/.3); bx=(48,46,220,124) if V else (PW+50,56,PW+220,134)
    b=np.zeros((H,W),np.uint8); q=(b[bx[1]:bx[3],bx[0]:bx[2]]); h=bx[3]-bx[1]; cv2.rectangle(q,(h//2,0),(q.shape[1]-h//2,h),255,-1); cv2.circle(q,(h//2,h//2),h//2,255,-1,cv2.LINE_AA); cv2.circle(q,(q.shape[1]-h//2,h//2),h//2,255,-1,cv2.LINE_AA); m=q[...,None]/255.; col=GR*.9*(1-on)+BL*on; col=col*(1-.35*pr); r=x[bx[1]:bx[3],bx[0]:bx[2]]; r[:]=r*(1-m)+col*m
    x=put(x,txt('نشر' if t<27.6 else 'اتنشر',ARB,36),np.ones(3,np.float32),(bx[0]+bx[2])/2,(bx[1]+bx[3])/2-3,1,0)
    i=max(j for j,s in enumerate(STATE) if s[0]<=t); ts,cur,ch=STATE[i]; big=lerp(1,1.35,sm((t-24.4)/.3)) if V else lerp(1,1.3,sm((t-24.4)/.3)); w=0
    if cur:
        z=fit(cur,ARB,int(TS*big),(W if V else W-PW)-130); f=ImageFont.truetype(ARB,z); w=f.getlength(cur,direction='rtl'); x=put(x,txt(cur,ARB,z),DK,TX,TY,1,0,anchor='r')
        if t-ts>.28 and cur in EN and not os.environ.get('CLEAN'): x=put(x,txt(EN[cur],IM,34),GR*.85,TX,TY+z*.98,sm((t-ts-.28)/.2),0,anchor='r')
    elif 16.9<t<24.4 or t<.35: x=put(x,txt('اكتب وصف العربية…',AR,58),GR*1.25,TX-14,TY,.8,0,anchor='r')
    if (t-ts<.45 or (t%1.06)<.56) and t<27.1: cxx=int(TX-w-10) if cur else int(TX+4); cv2.rectangle(x,(cxx-3,int(TY-58*big)),(cxx+3,int(TY+52*big)),tuple(float(v) for v in BL),-1)
    if V:
        for tk,c in KEYS:
            if 0<=t-tk<.11:
                c=ALI.get(c,c); bb=[b for n,b in KB if n==c]
                if bb: b=[int(v) for v in bb[0]]; x[b[1]:b[3],b[0]:b[2]]*=.80
    for j,(tn,ar,en) in enumerate(NOTE):                      # the only answer an Egyptian advert ever gets
        k=eo((t-tn)/.32)
        if t>tn:
            later=sum(eo((t-n[0])/.32) for n in NOTE[j+1:]); wd,hh=(W-80,150) if V else (820,130); X0=int(W/2-wd/2) if V else W-wd-50; Y0=int(lerp(-190,44,k)+later*(hh+16)); im=np.zeros((hh,wd),np.uint8); cv2.rectangle(im,(38,0),(wd-38,hh),255,-1); cv2.rectangle(im,(0,38),(wd,hh-38),255,-1)
            for a_,b_ in((38,38),(wd-39,38),(38,hh-39),(wd-39,hh-39)): cv2.circle(im,(a_,b_),38,255,-1,cv2.LINE_AA)
            ya,yb=max(0,Y0),min(H,Y0+hh)
            if yb>ya:
                s0,s1=max(0,ya-26),min(H,yb+40); sh=np.zeros((s1-s0,W),np.float32); sh[ya-s0:yb-s0,X0:X0+wd]=.30; x[s0:s1]*=1-cv2.GaussianBlur(sh,(0,0),15)[...,None]
                m=im[ya-Y0:yb-Y0,:,None]/255.; r=x[ya:yb,X0:X0+wd]; r[:]=r*(1-m)+np.array([.995,.993,.988],np.float32)*m
                x=put(x,txt(ar,ARB,54),DK,X0+wd-130,Y0+hh/2-6,1,0,anchor='r'); cv2.circle(x,(X0+wd-68,Y0+hh//2),37,(.80,.79,.77),-1,cv2.LINE_AA); cv2.circle(x,(X0+wd-68,Y0+hh//2-9),13,(.97,.97,.96),-1,cv2.LINE_AA); cv2.ellipse(x,(X0+wd-68,Y0+hh//2+24),(22,15),0,180,360,(.97,.97,.96),-1,cv2.LINE_AA)
                if not os.environ.get('CLEAN'): x=put(x,txt(en,IM,29),GR*.9,X0+46,Y0+hh/2,1,0,anchor='l')
    return x*(1-sm((t-E0+.35)/.35))
def sound(m):
    r=np.random.default_rng(3)
    for i,(t,c) in enumerate(KEYS):
        q=r.random(); lo=c in '< '
        m.add(t,'2585',.17 if lo else .13+.05*q,dur=.09,rate=(1.25 if lo else 1.7)+.25*q,lo=700)
    m.add(P0,'2389',.20,dur=1.2,lo=900,rate=.8); m.add(P0+1.25,'1898',.50,rate=.62,lo=500,a=.1,b=.4); m.add(P0+2.4,'2389',.26,dur=2.4,lo=1100,rate=.7,b=.6); m.add(P0+4.6,'871',.05,lo=1600,dur=1.6)
    m.add(26.0,sub(86,44,.7),.45); m.add(27.1,'2585',.4,rate=1.0); m.add(27.3,'2607',.14,rate=1.3)
    for j,(t,*_) in enumerate(NOTE):
        n=int(.55*SR); a=np.arange(n)/SR; y=(np.sin(2*np.pi*1318*a)*np.exp(-a*13)+.7*np.sin(2*np.pi*1760*np.maximum(a-.085,0))*np.exp(-np.maximum(a-.085,0)*11)*(a>.085)).astype(np.float32); m.add(t,np.stack([y,y],1),.26)
    m.add(E0,sub(66,42,1.4),.3); m.music('j155583',0,.34,((0,.55),(4.3,.55),(8.0,.35),(9.3,.55),(12.5,.35),(13.6,.55),(15.9,.0),(18.9,.0),(20.2,.75),(24.2,.8),(26,.5),(28.4,.8),(31.9,.9),(36.4,.6)))
if __name__=='__main__': mk('fabrika',draw,DUR,sound,-16,dict(vig=.04,hal=.0,grain=.008))
