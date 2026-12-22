"""SupaKoto «هي بتكتب...» / She's typing: a car that can't stop texting its owner. Then she gets TAKAI, and lets him sleep.
The chat interface is original (not any app's). Footage is what the car is looking at.
"""
import math, sys, numpy as np, cv2
import sk
from sk import *
from PIL import ImageFilter
END,E0=46.0,40.6
D='/home/user/supakoto/dl3/'; C='/home/user/tools/takai-work-v7/clips/'
SM=lambda w:FONTS+f'PX-{w}.ttf'
DAY=dict(exp=-.25,sat=.85,wb=(1.03,1,.95),contrast=1.05); NIT=dict(exp=-.1,sat=.8,wb=(.92,.98,1.1),contrast=1.05)
SHOTS=[(0.0,4.6,D+'mk16380.mp4',.4,.8,(1.03,1.10),.5,.5,DAY),
       (4.6,8.4,D+'px156841.mp4',1.0,.8,(1.12,1.2),.75,.4,DAY),
       (8.4,11.4,D+'px244816.mp4',1.0,1.0,(1.30,1.36),.98,.6,DAY),
       (11.4,15.0,D+'px39263.mp4',1.0,.8,(1.36,1.46),1.0,.35,DAY),
       (15.0,21.4,D+'px80344.mp4',.8,.8,(1.03,1.12),.4,.5,DAY),
       (21.4,29.2,D+'px28767.mp4',.8,.7,(1.02,1.12),.4,.5,NIT),
       (29.2,33.6,C+'mk74.mp4',1.0,.7,(1.02,1.08),.4,.5,dict(exp=.15,sat=.95,wb=(1,1,1),contrast=1.05)),
       (33.6,36.5,C+'mk63.mp4',4.0,.42,(1.02,1.08),.4,.5,dict(exp=-.15,sat=.9,wb=(.98,1,1.02),contrast=1.05)),
       (36.5,E0,C+'mk31414.mp4',.2,.7,(1.25,1.33),.85,.6,dict(exp=.25,sat=.6,wb=(1.05,1,.92),contrast=1.0))]
# (t shown, who, arabic, english, seconds of typing before it); who: s = the car, h = him, d = divider
MSG=[(1.0,'h','ركنتك تحت شجرة. ضل.','Parked you under a tree. Shade.',0),
     (3.0,'s','فيه حمامة.',"There's a pigeon.",.9),
     (4.2,'h','طبيعي.','Normal.',0),
     (6.2,'s','بتبصلي.',"She's looking at me.",1.0),
     (8.7,'s','جابت صاحبتها.','She brought a friend.',1.1),
     (10.2,'h','مش هيعملوا حاجة.',"They won't do anything.",0),
     (13.2,'s','عملوا.','They did.',1.5),
     (15.9,'s','عربية السوبرماركت بتقرّب.','The shopping trolley is coming.',.9),
     (17.4,'h','حد ماسكها؟','Is anyone holding it?',0),
     (18.9,'s','لأ.','No.',.8),
     (21.7,'d','٣:٠٧ الفجر','3:07 AM',0),
     (22.7,'s','إنت صاحي؟','You awake?',.8),
     (24.8,'s','فيه حد ماشي جنبي بمفتاح.','Someone is walking past me with a key.',1.4),
     (26.3,'h','أنا نازل.',"I'm coming down.",0),
     (29.5,'d','بعد سوباكوتو','AFTER SUPAKOTO',0),
     (31.2,'s','عربية السوبرماركت رجعت.','The trolley is back.',1.0),
     (32.5,'h','وبعدين؟؟','And??',0),
     (34.6,'s','ولا حاجة. خليها.','Nothing. Let her.',1.5),
     (36.7,'s','نام إنت.','Go to sleep.',1.2)]
RESET=[0,15.2,21.5,29.3]                       # the thread clears on a new chapter
S=2                                            # supersample
def rr(w,h,r,tail=None):
    m=Image.new('L',(w*S,h*S),0); d=ImageDraw.Draw(m); d.rounded_rectangle([0,0,w*S-1,h*S-1],r*S,fill=255)
    if tail=='l': d.rounded_rectangle([0,(h-r)*S,r*S,h*S-1],8*S,fill=255)
    if tail=='r': d.rounded_rectangle([(w-r)*S,(h-r)*S,w*S-1,h*S-1],8*S,fill=255)
    return np.asarray(m.resize((w,h),Image.LANCZOS),np.float32)/255
_b={}
def bubble(ar,en,who):
    """(alpha mask, text layer arabic, text layer english)"""
    k=(ar,who)
    if k in _b: return _b[k]
    fa=ImageFont.truetype(SM(600),60); fe=ImageFont.truetype(L.FONT_EN_R,27)
    wa=fa.getlength(ar,direction='rtl'); we=fe.getlength(en); w=int(max(wa,we)+92); h=158; m=rr(w,h,44,'l' if who=='s' else 'r')
    t=Image.new('L',(w,h),0); d=ImageDraw.Draw(t); d.text((w-46,60),ar,font=fa,fill=255,anchor='rm',direction='rtl'); e=Image.new('L',(w,h),0); ImageDraw.Draw(e).text((w-46,119),en,font=fe,fill=255,anchor='rm')
    _b[k]=(m,np.asarray(t,np.float32)/255,np.asarray(e,np.float32)/255); return _b[k]
CARC=np.array([.70,.055,.09],np.float32); HIM=np.array([.93,.93,.92],np.float32)
def blit(x,m,rgb,x0,y0,a,k=1.0,layers=(),anchor=0.0):
    h,w=m.shape
    if k!=1:
        nw,nh=max(2,int(w*k)),max(2,int(h*k)); f=lambda q:cv2.resize(q,(nw,nh),interpolation=cv2.INTER_LINEAR); x0+=(w-nw)*anchor; y0+=h-nh; m=f(m); layers=[(f(q),c,o) for q,c,o in layers]; h,w=nh,nw
    x0,y0=int(round(x0)),int(round(y0)); ya,yb=max(BAR,y0),min(H-BAR,y0+h)
    if yb<=ya: return x
    xa,xb=max(0,x0),min(W,x0+w); sl=np.s_[ya-y0:yb-y0,xa-x0:xb-x0]; pad=40; yA,yB,xA,xB=max(BAR,ya-pad),min(H-BAR,yb+pad),max(0,xa-pad),min(W,xb+pad)
    sh=np.zeros((yB-yA,xB-xA),np.float32); sh[ya-yA:yb-yA,xa-xA:xb-xA]=m[sl]; x[yA:yB,xA:xB]*=(1-.38*a*cv2.GaussianBlur(sh,(0,0),16))[...,None]
    r=x[ya:yb,xa:xb]; q=(m[sl]*a)[...,None]; c=rgb
    for l,col,o in layers: c=c*(1-l[sl][...,None]*o)+col*l[sl][...,None]*o
    r[:]=r*(1-q)+c*q; return x
def pop(d): return 1 if d>.42 else max(.01,1-math.exp(-d*13)*math.cos(d*19))
RGT,LFT=W-150,W-1030                           # the thread's column
GAP,BH=20,158
def dots(x,t,d,y,a):
    m=rr(178,96,44,'l'); x=blit(x,m,CARC,LFT,y+(BH-96),a,pop(d)); 
    if d>.12:
        for i in range(3):
            u=(t*1.5-i*.18)%1; o=math.sin(math.pi*min(1,u*2.2)) if u<.46 else 0; cv2.circle(x,(int(LFT+52+i*37),int(y+BH-48-9*o)),10,tuple(float(v) for v in np.array([1,.86,.86])*(.6+.4*o)*a+x[int(y+BH-48),int(LFT+30)]*(1-a)),-1,cv2.LINE_AA)
    return x
_mk=np.clip((np.arange(W)-W*.30)/(W*.32),0,1)[None,:,None].astype(np.float32); _mk=_mk*_mk*(3-2*_mk)
def over(x,t):
    if t>=E0: return x
    out=1-smooth((t-(E0-.55))/.4); x=x*(1-.52*_mk*out); ch=max(r for r in RESET if r<=t); nx=min([r for r in RESET if r>t]+[99]); fade=(1-smooth((t-nx+.22)/.2))*out
    M=[m for m in MSG if ch<=m[0]<nx]; y=H-BAR-70-BH
    # typing indicator occupies the bottom slot, pushing the thread up
    PP=.17                                   # the thread makes room just before a bubble lands
    ty=[m for m in M if m[1]=='s' and m[0]-m[4]-PP<=t<m[0]]; lift=0
    if ty: st0=ty[0][0]-ty[0][4]; lift=smooth((t-st0+PP)/PP)*(96+GAP)+smooth((t-ty[0][0]+PP)/PP)*(BH-96); ty=ty if t>=st0 else []
    pos=0; rows=[]
    for m in reversed([m for m in M if m[0]-(PP if m[1]!='s' else 0)<=t]):
        d=t-m[0]; hh=(74 if m[1]=='d' else BH)+GAP; g=1 if m[1]=='s' else smooth((d+PP)/PP)
        if d>=0: rows.append((m,pos,d))
        pos+=hh*g
    for m,p,d in rows:
        yy=y-p-lift; age=max(0,(BAR+215-yy)/110); a=fade*max(0,1-age); 
        if a<=0.01: continue
        if m[1]=='d':
            cx=(LFT+RGT)/2; q=smooth(d/.4)*a; x=put(x,text_alpha(m[2],SM(700),40,rtl=True),INK,cx=cx,cy=yy+BH-66,alpha=q,shadow=.5); x=tag(x,m[3],cx,yy+BH-14,INK,alpha=q*.7,size=18,track=.3); continue
        b,ta,te=bubble(m[2],m[3],m[1]); w=b.shape[1]; mine=m[1]=='h'
        x=blit(x,b,HIM if mine else CARC,RGT-w if mine else LFT,yy,a,pop(d),[(ta,np.array([.06,.06,.07],np.float32) if mine else np.array([1,.97,.95],np.float32),1),(te,np.array([.06,.06,.07],np.float32) if mine else np.array([1,.9,.88],np.float32),.72)],1.0 if mine else 0.0)
    if ty: x=dots(x,t,t-(ty[0][0]-ty[0][4]),y,fade)
    # header: who is this
    a=smooth((t-.2)/.4)*out; hx=RGT-46; hy=BAR+72
    if a>0:
        cv2.circle(x,(hx,hy),41,tuple(float(v) for v in CARC*a+x[hy,hx]*(1-a)),-1,cv2.LINE_AA); x=put(x,caricon(),INK,cx=hx,cy=hy,alpha=a,shadow=0)
        x=put(x,text_alpha('عربيتي',SM(700),44,rtl=True),INK,right=hx-20,cy=hy-17,alpha=a,shadow=.6)
        st=('بتكتب...' if ty else 'نايمة' if t>38.2 else 'متصلة'); x=put(x,text_alpha(st,SM(500),27,rtl=True),np.array([1.,.55,.55],np.float32) if ty else INK*.8,right=hx-20,cy=hy+27,alpha=a*.95,shadow=.6)
    # splat / bang
    return x
_ci=None
def caricon():
    global _ci
    if _ci is None:
        im=Image.new('L',(240,240),0); d=ImageDraw.Draw(im); d.rounded_rectangle([34,108,206,164],22,fill=255); d.polygon([(66,112),(88,72),(152,72),(176,112)],fill=255); d.polygon([(82,106),(97,82),(117,82),(117,106)],fill=0); d.polygon([(125,106),(125,82),(146,82),(160,106)],fill=0)
        for c in(74,166): d.ellipse([c-23,141,c+23,187],fill=0); d.ellipse([c-16,148,c+16,180],fill=255)
        _ci=np.asarray(im.resize((64,64),Image.LANCZOS),np.float32)/255
    return _ci
BANG=20.0; SPL=12.4
def pre(x,t):
    d=t-BANG
    if 0<=d<.7: x=np.roll(x,(int(26*math.exp(-d*7)*math.cos(d*62)),int(34*math.exp(-d*7)*math.sin(d*50+1))),(0,1))
    if BANG<=t<BANG+.07: x=x*0+.9
    return x
CAPS=[(1.5,4.3,'','',{})] if False else []
configure(END=END,E0=E0,SHOTS=SHOTS,CAPS=CAPS,OVER=over,PRE=pre,CTA_AR='خلّيها تبطّل تقلق.',CTA_EN='Give her nothing to worry about.   ·   Save your future.')
def sound(out):
    from sfx import Mix,sub,noise,SR
    m=Mix(END)
    m.add(0,'2472',.20,dur=15,a=.4,b=.3,lo=500); m.add(0,'369',.12,dur=21.3,a=.5,b=.3); m.add(21.4,'1789',.16,dur=7.8,a=.4,b=.3); m.add(29.2,'2472',.10,dur=10,a=1,b=2,lo=700)
    for t,w,a,e,ty in MSG:
        if w=='s':
            m.add(t-.01,'2354',.42,pan=-.25)
            for i in range(int(ty/.13)): m.add(t-ty+i*.13+(i*37%5)*.008,'2364',.035,dur=.08,rate=1.6+.1*(i%3),pan=-.25)
        elif w=='h': m.add(t-.01,'2358',.36,pan=.25)
    m.add(4.7,'2432',.32,dur=1.0,pan=-.4); m.add(8.45,'2432',.40,dur=1.4,pan=-.4); m.add(SPL,'2889',.75,dur=1.0,pan=-.15)
    m.add(15.6,'2838',.0); r=noise(4.5,700,3200,3)*(np.linspace(.05,1,int(4.5*SR))**2)[:,None]*(.65+.35*np.sign(np.sin(np.arange(int(4.5*SR))/SR*2*np.pi*13)))[:,None]; m.add(BANG-4.5,r,.24,a=.2,b=.01)
    m.add(BANG-.01,'2177',.85,dur=1.2,wet=.25); m.add(BANG,sub(110,38,.7),1.0); m.add(BANG+.5,'718',.0)
    m.add(21.5,sub(55,45,3),.35); m.add(23.6,'2838',.28,dur=1.6,pan=-.6,wet=.35); m.add(26.0,'494',.30,dur=1.6)
    m.add(27.4,'3129',.0); m.add(29.2,'1490',.3); m.add(29.25,'871',.12,lo=1200); q=noise(1.5,700,3200,8)*np.hanning(int(1.5*SR))[:,None]*(.65+.35*np.sign(np.sin(np.arange(int(1.5*SR))/SR*2*np.pi*13)))[:,None]; m.add(29.9,q,.12); m.add(33.9,'2177',.16,dur=.7,hi=1800,wet=.2); m.add(38.2,'2585',.22,rate=.8)
    m.add(E0+.1,sub(62,34,1.8),.4)
    m.music('z636238',0,.55,((0,.0),(.3,.9),(SPL-.05,.9),(SPL,0),(SPL+1.1,0),(SPL+1.2,.9),(BANG-.05,1),(BANG,0),(END,0)))
    m.music('z636238',4,.55,((29.0,0),(29.3,.95),(END,.95)),t0=29.0)
    m.save(out)
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='sound': sound(sys.argv[2])
    else: main()
