"""SUPAKOTO 3 'The people you love': a police file. The victim is your car, the suspects are your family. Case dismissed."""
from eng import *
DUR=37.8; E0=32.8; RE='/home/user/nine/raw/evidence/'; EV='/home/user/nine/ev/'
def R(n):
    p=RE+n+'.jpg'; p=p if os.path.exists(p) else RE+'test_'+n+'.jpg'
    if not os.path.exists(p): return None
    a=cv2.imread(p)[...,::-1]; return (cv2.resize(a,(1080,1920),interpolation=cv2.INTER_CUBIC) if a.shape[0]!=1920 else a).astype(np.float32)/255
def nz(h,w,s,seed): a=cv2.GaussianBlur(np.random.default_rng(seed).normal(0,1,(h,w)).astype(np.float32),(0,0),s); return (a-a.min())/(a.max()-a.min())
# ---- plates, all 1080 x 1920
def tea():
    ph=cv2.imread('/home/user/supakoto/gallery/sk-188.webp')[...,::-1].astype(np.float32)/255; w=300; x0,y0=640,556; c=ph[y0:y0+int(w*16/9)+1,x0:x0+w]; bg=cv2.GaussianBlur(cv2.resize(c,(1080,1920),interpolation=cv2.INTER_CUBIC),(0,0),2.2)
    a,r,b=(np.maximum(R(f'tea_000{i}'),.004) for i in range(3)); k=cv2.GaussianBlur(b,(0,0),3); lum=k.mean(2,keepdims=True)
    f=lambda q: np.clip(bg*np.clip(q/k,0,3.2)+np.clip(q-1.05*k,0,1)*.35,0,1)
    A=f(a); yy,xx=np.mgrid[0:1920,0:1080].astype(np.float32); box=np.clip((xx-262)/24,0,1)*np.clip((745-xx)/24,0,1)*np.clip((yy-560)/30,0,1); m=cv2.GaussianBlur((np.clip((A[...,0]-A[...,2]-.10)*5,0,1)*box).astype(np.float32),(0,0),2.)[...,None]
    dn=np.clip((yy-640)/420,0,1)[...,None]; A=A*(1-m)+m*np.clip(A*np.array([.70,.36,.34],np.float32)*(1-.30*dn)+A.max(2,keepdims=True)**4*.10,0,1)      # koshary tea: red-brown, nearly black at the bottom. Never amber
    return A,f(r),bg
def grade(x,s=1.12,c=1.10): g=x.mean(2,keepdims=True); x=g+(x-g)*s; return np.clip((x-.42)*c+.42,0,1)*np.array([.985,1.,1.02],np.float32)
def handle():
    c=cv2.VideoCapture('/home/user/nine/mix/v/24799.mp4'); A=[]
    for i in range(34):
        ok,f=c.read()
        if i>=4: A.append(f.astype(np.float32))
    f0=np.stack([A[0],A[1],A[2],A[3],A[4]]).mean(0)[...,::-1]/255; q=f0[:,322:727]; x=cv2.resize(q,(1080,1920),interpolation=cv2.INTER_LANCZOS4); x=cv2.addWeighted(x,1.5,cv2.GaussianBlur(x,(0,0),3.2),-.5,0); x=np.clip(x,0,1); s=np.zeros((1920,1080),np.float32); r=np.random.default_rng(12)
    for cx,cy,n,L,sp in((520,742,11,175,300),(700,800,6,110,120),(380,1175,5,70,140)):
        for i in range(n):
            u=np.linspace(0,1,40); a0=1.25+r.normal(0,.16); l=L*r.uniform(.45,1.1); px=cx+r.uniform(-.5,.5)*sp; py=cy+r.uniform(-34,34); X=px+np.cos(a0)*l*(u-.5)+24*np.sin(u*2.4)*r.uniform(-.5,1); Y=py+np.sin(a0)*l*(u-.5); al=r.uniform(.45,1); w=r.integers(2,5)
            for j in range(39): cv2.line(s,(int(X[j]*8),int(Y[j]*8)),(int(X[j+1]*8),int(Y[j+1]*8)),float(al*math.sin(math.pi*min(1,u[j]*1.15+.05))),int(w),cv2.LINE_AA,3)
    s=cv2.GaussianBlur(s,(0,0),1.1)*(.45+.75*nz(1920,1080,3,4)); y=x*(1-s[...,None]*.72)+s[...,None]*.72*np.array([.72,.76,.84],np.float32); g=cv2.Sobel(cv2.GaussianBlur(s,(0,0),1.6),cv2.CV_32F,1,0,ksize=3)[...,None]; return np.clip(y+g*.18,0,1),x
def tag(x,k,cx,cy,s,rot):
    t=cv2.imread(EV+f'n{k}.png')[...,::-1].astype(np.float32)/255; h,w=t.shape[:2]; f=s/h; M=cv2.getRotationMatrix2D((w/2,h/2),rot,f); M[:,2]+=(cx-w/2,cy-h/2); a=cv2.warpAffine(np.ones((h,w),np.float32),M,(1080,1920)); q=cv2.warpAffine(t,M,(1080,1920),flags=cv2.INTER_AREA); sh=cv2.GaussianBlur(np.roll(a,(10,-7),(0,1)),(0,0),9)[...,None]*.55; x=x*(1-sh); a=a[...,None]; return x*(1-a)+q*.86*a
P={}
def plates():
    if P: return P
    t0,t1,t2=tea(); wb=np.array([1.05,1.03,.93],np.float32); P['tA'],P['tB'],P['tC']=(np.clip(grade(q,1.05)*wb,0,1) for q in(t0,t1,t2))
    for n in('case','bike'):
        a=R(n+'_0000'); b=R(n+'_0001'); b=b if b is not None else a; P[n[0]+'A'],P[n[0]+'B']=(np.clip(grade(q)*(1.22 if n=='case' else 1.08),0,1) for q in(a,b)); c=R(n+'C_0001'); P[n[0]+'C']=np.clip(grade(c if c is not None else b)*(1.22 if n=='case' else 1.08),0,1)
    a,c=handle(); P['nB']=grade(a); P['nA']=tag(P['nB'],4,245,1420,250,5); P['nC']=grade(c); P['nB']=tag(P['nB'],4,245,1420,250,5); P['nC']=tag(P['nC'],4,245,1420,250,5); return P
def cam(a,z,cx=.5,cy=.5,rot=0):
    k=z*max(W/1080,H/1920); M=cv2.getRotationMatrix2D((cx*1080,cy*1920),rot,k); M[:,2]+=(W/2-cx*1080,H/2-cy*1920)
    # never look past the edge of the plate
    if not rot: M[0,2]=min(0,max(W-1080*k,M[0,2])); M[1,2]=min(0,max(H-1920*k,M[1,2]))
    return cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_CUBIC if k>1 else cv2.INTER_AREA,borderMode=cv2.BORDER_REFLECT)
# ---- the board
BW,BH=1700,3000; PR=[('t',470,860,-4.,'أبوك'),('c',1230,960,3.5,'أمك'),('b',480,1950,3.,'ابن أختك'),('n',1235,2050,-3.5,'خطيبتك')]; PW,PH=600,800; B={}
def board():
    if B: return B
    p=plates(); l=cv2.imread('/home/user/supakoto/r4/tex/rough_linen/Diffuse.jpg'); l=cv2.resize(l,(1000,1000),interpolation=cv2.INTER_AREA); l=np.tile(l,(3,2,1))[:BH,:BW].astype(np.float32)/255; g=l.mean(2,keepdims=True); g=g/g.mean(); bg=np.array([.085,.115,.105],np.float32)*(g**1.6); O=[bg.copy(),bg.copy()]; ms=[]; pins=[]
    CR={'t':(700,1130,690),'c':(540,840,860),'b':(560,840,860),'n':(560,880,980)}
    for k,cx,cy,ro,nm in PR:
        s=PW+56; h=PH+190; rr=[]
        for v in 'BC':
            im=np.zeros((h,s,3),np.float32)+np.array([.90,.89,.86],np.float32); x,y,w=CR[k]; hh=w*PH/PW; x0=int(np.clip(x-w/2,0,1080-w)); y0=int(np.clip(y-hh/2,0,1920-hh)); im[28:28+PH,28:28+PW]=cv2.resize(p[k+v][y0:y0+int(hh),x0:x0+w],(PW,PH),interpolation=cv2.INTER_AREA)
            t=txt(nm,ARB,92); tw=t.shape[1]; yy=28+PH+80-t.shape[0]//2; xx=(s-tw)//2; q=im[max(yy,28+PH):yy+t.shape[0],xx:xx+tw]; m=t[max(0,28+PH-yy):][:q.shape[0]][...,None]; q[:]=q*(1-m)+np.array([.10,.11,.16],np.float32)*m; rr.append(im*(.96+.06*nz(h,s,60,3)[...,None]))
        M=cv2.getRotationMatrix2D((s/2,h/2),ro,1); M[:,2]+=(cx-s/2,cy-h/2+60); a=cv2.warpAffine(np.ones((h,s),np.float32),M,(BW,BH)); sh=cv2.GaussianBlur(np.roll(a,(26,-12),(0,1)),(0,0),22)[...,None]*.62
        for i in(0,1): O[i]=O[i]*(1-sh)*(1-a[...,None])+cv2.warpAffine(rr[i],M,(BW,BH))*a[...,None]
        ms.append(a); an=math.radians(ro); d=h/2-14; pins.append((cx-d*math.sin(an),cy+60-d*math.cos(an)))
    c=(BW/2,1505.)                                          # the note everything points to
    n=np.zeros((230,500,3),np.float32)+np.array([.93,.80,.36],np.float32); t=txt('تزعق لمين؟',ARB,84); y=(230-t.shape[0])//2; x=(500-t.shape[1])//2; n[y:y+t.shape[0],x:x+t.shape[1]]=n[y:y+t.shape[0],x:x+t.shape[1]]*(1-t[...,None])+np.array([.12,.10,.08],np.float32)*t[...,None]; M=cv2.getRotationMatrix2D((250,115),2.,1); M[:,2]+=(c[0]-250,c[1]-115+70); a=cv2.warpAffine(np.ones((230,500),np.float32),M,(BW,BH)); sh=cv2.GaussianBlur(np.roll(a,(20,-9),(0,1)),(0,0),15)[...,None]*.6
    for i in(0,1):
        O[i]=O[i]*(1-sh)*(1-a[...,None])+cv2.warpAffine(n,M,(BW,BH))*a[...,None]
        for q in pins:
            Lm=np.zeros((BH,BW),np.float32); u=np.linspace(0,1,40); X=q[0]+(c[0]-q[0])*u; Y=q[1]+(c[1]-20-q[1])*u+38*np.sin(np.pi*u); pt=np.stack([X,Y],1)
            cv2.polylines(Lm,[np.round(pt*8).astype(int).reshape(-1,1,2)],False,1.,7,cv2.LINE_AA,3); O[i]=O[i]*(1-cv2.GaussianBlur(np.roll(Lm,(15,-7),(0,1)),(0,0),5)[...,None]*.6); O[i]=O[i]*(1-Lm[...,None])+np.array([.66,.05,.07],np.float32)*Lm[...,None]
        for q in pins+[(c[0],c[1]-20)]:
            yy,xx=np.mgrid[-40:41,-40:41].astype(np.float32); Y,X=int(q[1]),int(q[0]); r=O[i][Y-40:Y+41,X-40:X+41]; d=np.hypot(xx,yy); r*=1-np.clip(1-np.hypot(xx+7,yy-15)/26,0,1)[...,None]*.7; m=np.clip(20.5-d,0,1)[...,None]; sh_=(.55+.5*np.clip(1-np.hypot(xx+6,yy+7)/22,0,1)+.9*np.exp(-((xx+7)**2+(yy+8)**2)/14))[...,None]; r[:]=r*(1-m)+np.clip(np.array([.80,.07,.09],np.float32)*sh_+.35*np.exp(-((xx+7)**2+(yy+8)**2)/10)[...,None],0,1)*m
    B.update(a=O[0],b=O[1],m=np.max(ms,0)); yy,xx=np.mgrid[0:BH,0:BW].astype(np.float32); B['g']=(xx+yy*.35); B['l']=np.exp(-(((xx-BW/2)/(BW*.62))**2+((yy-BH*.47)/(BH*.42))**2)**1.2)[...,None]; return B
K=[(21.2,850,1640,1600),(23.6,850,1620,1480),(24.6,850,1590,900),(26.9,850,1600,820),(28.0,850,1640,1560),(32.8,850,1640,1640)]
def boardshot(t):
    b=board(); 
    for p,q in zip(K,K[1:]):
        if t<=q[0]: break
    u=sm((t-p[0])/(q[0]-p[0])); cx,cy,w=(lerp(p[i],q[i],u) for i in(1,2,3)); w=w if V else w*1.75; g=lerp(-250,3050,sm((t-27.35)/1.75)); k=W/w; M=np.float32([[k,0,W/2-k*cx],[0,k,H/2-k*cy]])
    if t<27.35: x=b['a']
    elif t>29.1: x=b['b']
    else: f=np.clip((g-b['g'])/30+.5,0,1)[...,None]; ln=np.exp(-((b['g']-g)/26)**2)[...,None]*b['m'][...,None]; gl=np.exp(-((b['g']-g+170)/130)**2)[...,None]*b['m'][...,None]; x=b['a']*(1-f)+b['b']*f+ln*.75*np.array([1,.93,.86],np.float32)+gl*.13
    x=x*(.34+1.02*b['l']); return np.clip(cv2.warpAffine(x,M,(W,H),flags=cv2.INTER_AREA if k<1 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT),0,1.2)
# ---- the edit: (start, plate, zoom from, zoom to, cx, cy)
S=[(1.7,'tA',1.42,1.62,.52,.52),(5.55,'tB',1.95,2.10,.56,.56),(6.75,'cA',1.0,1.10,.5,.60),(11.65,'cB',1.0,1.09,.5,.44),(12.8,'bA',1.0,1.10,.5,.62),(16.05,'bB',1.0,1.09,.5,.44),(17.2,'nA',1.0,1.07,.5,.52),(18.95,'nB',1.62,1.78,.52,.415),(21.2,None,0,0,0,0)]
FLASH=[s[0] for s in S]
vo=Voice('people',[(2.05,.03,1.5),(3.75,1.55,3.42),(7.05,4.4,6.62),(9.4,6.87,9.22),(13.0,10.0,11.3),(14.4,11.39,13.14),(17.4,13.92,15.46),(19.1,15.55,16.9),(22.0,17.38,18.86),(24.1,18.99,21.38),(27.3,21.55,23.3),(29.5,23.47,25.42)])
CAP=[(2.05,3.4,'دي كوباية شاي أبوك','That’s your dad’s glass of tea'),(3.75,5.35,'حطّها دقيقة… بس','He put it down for a minute. One minute'),(7.05,9.15,'دي شنطة أمك، راجعة من العمرة','That’s your mum’s suitcase, back from Umrah'),(9.4,11.5,'تلاتة وعشرين كيلو… غير زمزم','23 kilos. Not counting the Zamzam'),(13.0,14.2,'دي عجلة ابن أختك','That’s your nephew’s bike'),(14.4,15.95,'خالو بص! من غير إيدين!','Uncle, look! No hands!'),(17.4,18.85,'ودي ضوافر خطيبتك','And those are your fiancée’s nails'),(19.1,20.6,'الباب كان بيعلّق','The door was sticking'),(22.0,23.4,'محدش فيهم يقصد','None of them meant it'),(24.1,26.6,'وإنت… مش عارف تزعق لمين','And you… don’t know who to shout at'),(27.3,28.95,'إحنا بنحمي العربية منهم','We protect the car from them'),(29.5,31.25,'وبنحميهم… منك','And we protect them… from you')]
EX=[(1.95,6.6,'١','أبوك','your father'),(6.95,12.65,'٢','أمك','your mother'),(13.0,17.05,'٣','ابن أختك، ٦ سنين','your nephew, aged 6'),(17.4,21.05,'٤','خطيبتك','your fiancée')]
def steam(x,t,z):
    n=_g2(); h=np.clip((t*46)%700,0,700); yy,xx=np.mgrid[0:H//4,0:W//4].astype(np.float32); a=cv2.remap(n,(xx*1.5+22*np.sin(yy*.035+t*1.1)+100)%1023,(yy*.8+t*52)%1023,1); cx=W/8*1.03; w=(26+(H*.375/4-yy).clip(0)*.17)*z; e=np.exp(-((xx-cx-8*np.sin(yy*.03+t*.9))/w)**2)*np.clip((H*.378/4-yy)/26,0,1)*np.clip((yy-H*.10/4)/110,0,1); a=np.clip((a-.38)*2.6,0,1)*e*.95; x=x*(1-.34*np.exp(-(((np.arange(W,dtype=np.float32)[None,:]/W-.5)/.30)**2+((_yy()[...,0]/H-.20)/.19)**2)))[...,None]; a=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC)[...,None].clip(0,1); return x*(1-a)+a*np.array([.96,.96,.98],np.float32)
_n={}
def _g2():
    if 'a' not in _n: a=nz(1024,1024,16,5)*.6+nz(1024,1024,6,6)*.4; _n['a']=(a-a.min())/(a.max()-a.min())
    return _n['a']
def stamp(x,t):
    u=(t-31.42)
    if u<0: return x
    k=lerp(1.9,1.,eo(u/.13)); a=min(1,u/.07); T=txt('اتحفظ المحضر',ARB,150); h,w=T.shape; q=np.zeros((h+90,w+110),np.float32); q[45:45+h,55:55+w]=T; cv2.rectangle(q,(14,14),(w+95,h+75),1.,11,cv2.LINE_AA); q*=np.clip((cv2.resize(_g2(),(w+110,h+90))-.17)*6,.4,1); M=cv2.getRotationMatrix2D(((w+110)/2,(h+90)/2),9,k*(.92 if V else .85)); M[:,2]+=(W/2-(w+110)/2,H*.455-(h+90)/2); q=cv2.warpAffine(q,M,(W,H))[...,None]*a*.93; x=x*(1-.66*sm(u/.25)*np.exp(-((_yy()/H-.455)/.15)**2)); return x*(1-q)+np.array([.95,.10,.13],np.float32)*q
def _yy():
    if 'y' not in _n: _n['y']=np.mgrid[0:H,0:W][0].astype(np.float32)[...,None]
    return _n['y']
CLEAN=bool(os.environ.get('CLEAN'))
def draw(t):
    if t>=E0: return sk_end(t-E0,'عشان محدش يزعل من حد','So nobody has to be upset with anybody')
    if t<1.7:
        x=np.zeros((H,W,3),np.float32)+np.array([.020,.022,.026],np.float32)
        if CLEAN: return x
        a,b='محضر خدوش','المجني عليها: عربيتك'; n1=int(np.clip((t-.10)/.045,0,len(a))); n2=int(np.clip((t-.62)/.032,0,len(b))); X=W/2+(400 if V else 420)
        if n1: x=put(x,txt(a[:n1],ARB,128),INK,X,H*.45,1,0,anchor='r')
        if n2: x=put(x,txt(b[:n2],AR,70),RED*1.25,X,H*.45+135,1,0,anchor='r')
        x=put(x,txt('Scratch report. Victim: your car.',IM,32),INK*.7,X,H*.45+232,sm((t-.75)/.25),0,anchor='r'); return x
    i=max(j for j,s in enumerate(S) if t>=s[0]); s=S[i]; e=S[i+1][0] if i+1<len(S) else E0; u=(t-s[0])/(e-s[0])
    if s[1] is None: x=boardshot(t)
    else:
        z=lerp(s[2],s[3],u); hx,hy=.0012*math.sin(t*2.3),.0010*math.sin(t*1.7+1); x=cam(plates()[s[1]],z,s[4]+hx,s[5]+hy)
        if s[1]=='tA': x=steam(x,t,z)
        x=x*(.60+.40*np.exp(-(((_yy()/H-.52)/.62)**2)))
    d=min((t-f for f in FLASH if t>=f),default=9); f=math.exp(-d/.055); x=x*(1+2.6*f)+f*.55+.05*math.exp(-d/.35)                # the flash gun
    if CLEAN: return stamp(x*(1-sm((t-E0+.3)/.3)),t) if t>31.4 else x
    for a,b,n,w_,en in EX:
        q=win(t,a,b,.12,.12)
        if q>0:
            x=x*(1-.62*q*np.clip(1-_yy()/(H*.17),0,1)**.8); r=W*.925 if V else W*.95; x=put(x,txt(f'دليل {n}',ARB,62),INK,r,H*.052,q,.5,anchor='r'); x=put(x,txt(f'{"المتهمة" if n in "٢٤" else "المتهم"}: {w_}',AR,48),np.array([1.,.55,.52],np.float32),r,H*.052+76,q,.5,anchor='r'); x=put(x,txt(f'Exhibit {n.translate(str.maketrans("١٢٣٤","1234"))}. The accused: {en}',IM,27),INK*.85,r,H*.052+136,q,.5,anchor='r')
    k=max(win(t,a,b+.25,.14,.2) for a,b,*_ in CAP); x=x*(1-.5*k*np.exp(-((_yy()/H-(.815 if t<21.2 else .91))/.075)**2)); x=spoken(x,t,CAP,cy=H*(.80 if t<21.2 else .895) if V else H*.83,size=76,sh=.75)
    x=stamp(x,t); return x*(1-sm((t-E0+.3)/.3))
def sound(m):
    vo.lay(m,1.0)
    for i,t in enumerate(np.arange(.10,.55,.045)): m.add(t,'1125',.20,off=.05*(i%4),dur=.09)
    for i,t in enumerate(np.arange(.62,1.25,.05)): m.add(t,'1125',.16,off=.05*(i%5),dur=.09)
    for i,t in enumerate(FLASH):
        m.add(t-.02,'1133',.50,dur=.6); m.add(t,noise(.16,900,9000,i)*np.linspace(1,0,int(.16*SR))[:,None]**2,.24); m.add(t,sub(120,46,.22),.34)
        n=int(1.0*SR); w=np.linspace(0,1,n); y=np.sin(2*np.pi*np.cumsum(2600+4200*w**.6)/SR)*np.sin(np.pi*w)**.7; m.add(t+.18,np.stack([y,y],1),.012)            # recharging
    m.add(1.72,'2183',.30,rate=1.1); m.add(5.58,'2183',.16,rate=1.35); m.add(6.62,'2389',.0+.10,dur=.8); m.add(6.8,sub(90,50,.3),.5); m.add(11.62,'1564',.18,dur=.8,hi=2500); m.add(12.55,'1604',.30,dur=1.4); m.add(15.98,'1564',.24,dur=.9); m.add(16.1,'1607',.22,dur=1.2,rate=.9); m.add(17.1,'3129',.20,dur=1.2)
    m.add(0,'2678',.05,dur=E0,a=.4,b=.8,hi=1800); m.add(21.25,'2389',.10,dur=1.); m.add(27.4,'2607',.20,rate=.8,dur=1.6); m.add(27.9,'871',.05,lo=1800)
    m.add(31.42,sub(110,42,.35),.85); m.add(31.42,noise(.10,200,3000,3)*np.linspace(1,0,int(.1*SR))[:,None]**2,.5); m.add(31.42,'1564',.20,dur=.5,hi=1500); m.add(E0,sub(66,42,1.4),.3)
    m.music('z652725',0,.42,((0,.0),(1.6,.0),(1.75,.75),(20.9,.75),(21.3,.42),(24.4,.40),(26.6,.18),(27.2,.6),(31.3,.7),(31.42,.0),(32.3,.0),(32.8,.85),(37,.6)))
    for t,a,b in vo.s: m.dip(t,t+b-a,.55)
if __name__=='__main__': mk('people',draw,DUR,sound,-16)
