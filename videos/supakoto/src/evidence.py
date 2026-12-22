"""SupaKoto «مفيش دليل» / No Evidence: a police line-up of everything that scratches cars. They all confess.
There isn't a mark on her. Suspects are modelled and rendered in Blender (lineup3d.py); cat and car are footage.
"""
import math, sys, numpy as np, cv2
import sk
from sk import *
LUP='/home/user/supakoto/r3/out/'; D3='/home/user/supakoto/dl3/'; C='/home/user/tools/takai-work-v7/clips/'
END,E0=39.0,33.4
LAL=FONTS+'Lalezar-Regular.ttf'; MONO='/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Medium.ttf'
PAPER=np.array([.93,.90,.83],np.float32); SRED=np.array([.80,.10,.13],np.float32)
LAMPS=[3.7,4.2,4.7,5.2]
# suspect: start, key, line 1, line 2, english 1, english 2, stamp
SUS=[(7.0,'stone','كنت ماشية على ١٢٠.','خبطت في الكبّوت.','I was doing 120.','Hit her on the bonnet.','اعترفت'),
     (10.4,'key','كنت معدّي جنبها...','مامسكتش نفسي.','I was just walking past...',"Couldn't help myself.",'اعترف'),
     (13.8,'ball','العيال شاطوني!','أنا ماليش ذنب.','The kids kicked me!',"It's not my fault.",'اعترفت'),
     (17.2,'cart','اتزحلقت لوحدي.','محدش كان ماسكني.','I just rolled.','Nobody was holding me.','اعترف')]
SL=3.4; SIDE=1.55; STAMP=2.55
CAT,ALL,CAR,SHUT=20.6,24.4,26.8,31.4
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
_I={}
def still(n):
    if n not in _I:
        a=cv2.cvtColor(cv2.imread(LUP+n+'.png'),cv2.COLOR_BGR2RGB); _I[n]=a
    return _I[n]
def ken(n,u,z0,z1,cx=.5,cy=.5,t=0,dy=0):
    a=still(n); h,w=a.shape[:2]; z=z0+(z1-z0)*u; s=W/w*z
    jx,jy=3.2*math.sin(t*1.7)+1.8*math.sin(t*4.3),dy+2.6*math.sin(t*2.1+1)
    M=np.array([[s,0,(W-w*s)*cx+jx],[0,s,(H-h*s)*cy+jy]],np.float32)
    f=cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype(np.float32)/255
    return f
def wide(t,u):
    n=sum(t>=l for l in LAMPS); f=ken(f'on{n}',smooth(u),1.03,1.09,.5,.62,t)
    if n:                                    # tubes flicker as they strike
        d=t-LAMPS[n-1]
        if d<.22 and int(d*30)%3==1: f=ken(f'on{n-1}',smooth(u),1.03,1.09,.5,.62,t)
    return f
def allw(t,u): return ken('on4',smooth(u),1.06,1.20,.5,.66,t)
_g=np.clip((np.arange(W)/W-.40)/.30,0,1)[None,:,None].astype(np.float32); _g=_g*_g*(3-2*_g)
def mug(k,t0):
    def f(t,u):
        s=t-t0>=SIDE; v=(t-t0-(SIDE if s else 0))/(SL-SIDE if s else SIDE)
        x=ken(k+('_s' if s else '_f'),v,*((1.0,1.02) if k=='key' else (1.10,1.15) if s else (1.05,1.09)),.35,0 if k=='key' else .45,t,34 if k=='key' else 0)
        x=x**1.22*np.array([1.03,1.0,.93],np.float32)*(1.02-.55*np.clip(((xx/W-.36)/.62)**2+((yy/H-.42)/.75)**2,0,1.2))[...,None]
        return x*(1-.50*_g)
    return f
def cctv(f,t,u):
    g=(f@L.LUMA)[...,None]*np.array([.92,1.0,.95],np.float32)*1.05
    g*=(.90+.10*np.sin(np.arange(H)*math.pi/2+t*20))[:,None,None]
    b=int((t*190)%(H+300))-150; yy=np.arange(H); return g+(.05*np.exp(-((yy-b)/60.)**2))[:,None,None].astype(np.float32)
MARK=[(CAR+.55,560,470),(CAR+.95,900,640),(CAR+1.35,1230,430),(CAR+1.75,1500,610)]
def torch(f,t,u):
    v=t-CAR; px=W*(.12+.80*smooth(v/2.5)); py=H*(.52+.10*math.sin(v*2.4)); 
    op=smooth((v-2.45)/.8)                    # the torch finds nothing: the lights come up
    d=((xx-px)/330)**2+((yy-py)/290)**2; m=np.exp(-d*d*.8)
    return f*((.07+1.35*m)*(1-op)+1.12*op)[...,None]
def tent(x,n,cx,cy,a,s):
    w,h=int(74*s),int(84*s); p=np.array([[cx-w*.36,cy-h/2],[cx+w*.36,cy-h/2],[cx+w/2,cy+h/2],[cx-w/2,cy+h/2]])
    m=np.zeros((H,W),np.float32); cv2.fillPoly(m,[(p*16).astype(np.int32)],1.0,cv2.LINE_AA,4)
    sh=cv2.GaussianBlur(np.roll(m,(10,8),(0,1)),(0,0),10)*.6*a; x*=1-sh[...,None]
    x[:]=x*(1-m[...,None]*a)+m[...,None]*a*np.array([.96,.74,.08],np.float32)
    return put(x,text_alpha(str(n),INTER_M,int(52*s)),np.array([.05,.05,.05],np.float32),cx=cx,cy=cy+2,alpha=a,shadow=0)
SHOTS=[(0,3.3,lambda t,u:np.zeros((H,W,3),np.float32),0,1,(1,1),.5,.5,{}),(3.3,7.0,wide,0,1,(1,1),.5,.5,{})]
SHOTS+=[(t0,t0+SL,mug(k,t0),0,1,(1,1),.5,.5,{}) for t0,k,*_ in SUS]
SHOTS+=[(CAT,ALL,D3+'mk1538.mp4',7.6,1.0,(1.0,1.10),.62,.35,dict(exp=.05,sat=.2,wb=(1,1,1),contrast=1.15),cctv),
        (ALL,CAR,allw,0,1,(1,1),.5,.5,{}),
        (CAR,E0,C+'mk63.mp4',4.2,.55,(1.02,1.08),.4,.5,dict(exp=.05,sat=.95,wb=(1,1,1),contrast=1.08),torch)]
def wipe(x,s,font,size,color,cx,cy,k,a=1,shadow=.7):
    m=text_alpha(s,font,size,rtl=True); w=m.shape[1]; e=np.clip((np.arange(w)-(w-40)+k*(w-40+30))/30,0,1).astype(np.float32)
    return put(x,m*e[None],color,cx=cx,cy=cy,alpha=a,shadow=shadow)
_st={}
def stamp(x,s,cx,cy,size,t,t0,rot=-9,en=None,col=SRED):
    d=t-t0
    if d<0: return x
    if s not in _st:
        f=ImageFont.truetype(LAL,size); w=int(f.getlength(s,direction='rtl')); h=int(size*1.12); p=int(size*.30)
        eh=int(size*.42) if en else 0; im=Image.new('L',(w+2*p+40 if not en else max(w,int(size*3.6))+2*p+40,h+eh+2*p),0); d2=ImageDraw.Draw(im)
        d2.rounded_rectangle([10,10,im.width-11,im.height-11],int(size*.13),outline=255,width=max(6,size//13)); d2.text((im.width/2,p+h*.50),s,font=f,fill=255,anchor='mm',direction='rtl')
        if en: d2.text((im.width/2,p+h+eh*.45),en,font=ImageFont.truetype(INTER_M,int(size*.30)),fill=255,anchor='mm')
        im=im.rotate(-rot,expand=True,resample=Image.BICUBIC); a=np.asarray(im,np.float32)/255; r=np.random.default_rng(size)
        n=cv2.resize(r.random((im.height//3,im.width//3)).astype(np.float32),(im.width,im.height),interpolation=cv2.INTER_CUBIC); n2=cv2.resize(r.random((9,16)).astype(np.float32),(im.width,im.height),interpolation=cv2.INTER_CUBIC)
        _st[s]=a*np.clip((n*.75+n2*.7-.28)*3.2,.12,1)
    k=1+.9*max(0,1-d/.10)**2; a=_st[s]
    if k>1.01: a=cv2.resize(a,None,fx=k,fy=k)
    return put(x,a,col,cx=cx,cy=cy,alpha=min(1,.35+d/.10*.65)*.95,shadow=.25)
REP=[(.35,'محضر رقم ١٥','CASE NO. 15'),(1.15,'البلاغ: عربية اتخبطت.','REPORT: A CAR WAS HIT'),(2.05,'المشتبه فيهم: أربعة.','SUSPECTS: FOUR')]
def over(x,t):
    for i,(t0,a,e) in enumerate(REP):
        if t0<=t<3.4:
            k=min(1,(t-t0)/.55); al=1-smooth((t-3.05)/.25); k=math.floor(k*14)/14
            x=wipe(x,a,AR,78,PAPER,W/2,H*(.33+.165*i),k,al,0); n=int(k*len(e)); x=tag(x,e[:n]+' '*(len(e)-n),W/2,H*(.33+.165*i)+66,PAPER,alpha=al*.75,size=24,track=.3)
    if 3.3<t<7: 
        x=caption(x,t,(5.55,6.95,'طابور العرض.','The line-up.',dict(cy=.24,size=84)))
    for t0,k,a1,a2,e1,e2,st in SUS:
        if t0<=t<t0+SL:
            d=t-t0; cx=W*.705
            x=wipe(x,a1,AR,86,INK,cx,H*.37,ease_out((d-.25)/.7)); x=put(x,text_alpha(e1,ENI,38),INK*.9,cx=cx,cy=H*.37+76,alpha=smooth((d-.5)/.4),shadow=.6)
            x=wipe(x,a2,AR,86,INK,cx,H*.565,ease_out((d-SIDE-.05)/.6)); x=put(x,text_alpha(e2,ENI,38),INK*.9,cx=cx,cy=H*.565+76,alpha=smooth((d-SIDE-.25)/.4),shadow=.6)
            x=stamp(x,st,W*.70,H*.775,104,d,STAMP)
    if CAT<=t<ALL:
        d=t-CAT; m=1-smooth((t-ALL+.2)/.2)
        x=tag(x,'CAM 04   03:07:%02d'%(12+int(d)),245,BAR+52,INK,alpha=.9,size=24,track=.12,font=MONO)
        if int(d*2)%2==0: cv2.circle(x,(W-190,BAR+53),9,(.85,.1,.1),-1,cv2.LINE_AA)
        x=tag(x,'REC',W-135,BAR+52,INK,alpha=.9,size=24,track=.12,font=MONO)
        x=caption(x,t,(CAT+.3,CAT+1.9,'شاهدة عيان.','The eyewitness.',dict(cy=.80))); x=caption(x,t,(CAT+2.0,ALL-.05,'رفضت التعليق.','Declined to comment.',dict(cy=.80)))
    if ALL<=t<CAR: x=caption(x,t,(ALL+.2,CAR-.1,'كلهم اعترفوا.','They all confessed.',dict(cy=.22,size=96)))
    if CAR<=t<E0-.4:
        for i,(m0,mx,my) in enumerate(MARK):
            if t>m0:
                x=tent(x,i+1,mx,my,smooth((t-m0)/.08)*(1-smooth((t-SHUT+.05)/.2)),1+.35*max(0,1-(t-m0)/.12))
        x=caption(x,t,(CAR+.9,CAR+2.75,'بس مفيش دليل.','But there is no evidence.',dict(cy=.80,size=88)))
        x=caption(x,t,(CAR+2.85,SHUT-.05,'أصلها كانت لابسة تاكاي.','Turns out she was wearing TAKAI.',dict(cy=.80,size=84)))
        if t>=SHUT: x=stamp(x,'اتقفلت القضية',W/2,H*.5,210,t,SHUT,-7,'CASE CLOSED',PAPER)*(1-smooth((t-E0+.75)/.35))
    fl=0
    for t0,*_ in SUS:
        for q in(t0,t0+SIDE):
            if 0<=t-q<.5: fl=max(fl,math.exp(-(t-q)*11))
    return x+fl*1.1
def pre(x,t):                                # the stamps shake the camera
    for q,a in [(s[0]+STAMP,7) for s in SUS]+[(SHUT,16)]:
        d=t-q
        if 0<=d<.35: x=np.roll(x,(int(a*math.exp(-d*12)*math.cos(d*70)),int(a*.6*math.exp(-d*12)*math.sin(d*60))),(0,1))
    return x
configure(END=END,E0=E0,SHOTS=SHOTS,CAPS=[],OVER=over,PRE=pre,CTA_AR='درع شفاف... يتحمّل الضربات بدل الطلاء.',CTA_EN="A clear shield that takes the hits instead of the paint.   ·   Save your future.")
def sound(out):
    from sfx import Mix,sub,noise,SR
    m=Mix(END); r=np.random.default_rng(1)
    for i,(t0,a,e) in enumerate(REP):
        for j in range(11): m.add(t0+j*.05+r.uniform(-.008,.008),'1119' if j%3 else '1125',.20+.08*r.random(),pan=r.uniform(-.2,.2),dur=.12,rate=r.uniform(.9,1.15))
    m.add(3.05,'200',.0)
    for i,l in enumerate(LAMPS): m.add(l-.02,'2585',.55,rate=.75,wet=.45,vt=1.8,pan=-.5+.33*i); m.add(l,'2980',.16,rate=.8,dur=.6,hi=900,wet=.5,vt=2,pan=-.5+.33*i); m.add(l,sub(90,50,.35),.22)
    m.add(3.6,noise(20.8,95,105,2),.012,a=.5,b=.5,peak=False); m.add(5.2,noise(19.2,195,205,4),.010,peak=False)
    for (t0,*_),(f,g,rt) in zip(SUS,[('2177',.0,1),('2838',.30,1),('2077',.35,1),('835',.22,1)]):
        m.add(t0-.02,'1430',.75,wet=.2); m.add(t0+SIDE-.02,'1133',.75,wet=.2); m.add(t0,sub(70,40,.4),.2)
        if g: m.add(t0+.35,f,g,dur=1.0,wet=.25,rate=rt)
        m.add(t0+STAMP-.01,'2182',.55,dur=.4,hi=2600); m.add(t0+STAMP,sub(120,48,.35),.5)
    m.add(7.3,'2070',0) if False else None
    m.add(CAT-.05,'2568',.12); m.add(CAT,noise(ALL-CAT,300,5200,9),.018,peak=False); m.add(CAT+2.75,'45',.42,dur=1.4,wet=.15)
    m.add(ALL,'2585',.4,rate=.75,wet=.4); m.add(CAR-.35,'1461',.25)
    for i,(q,*_) in enumerate(MARK): m.add(q,'2364',.30,rate=.9+.08*i)
    m.add(CAR+2.45,'2585',.45,rate=.8,wet=.3); m.add(CAR+2.9,'871',.14,lo=1200)
    m.add(SHUT-.01,'2182',.9,dur=.5); m.add(SHUT,sub(130,36,.9),1.0); m.add(SHUT,'2368',0)
    m.add(E0+.1,sub(62,34,1.8),.45)
    m.music('z651358',0,.62,((3.2,0),(5.6,.9),(CAT-.02,.95),(CAT,.12),(ALL-.02,.12),(ALL,.95),(CAR,.95),(CAR+.1,.32),(CAR+2.4,.32),(CAR+2.5,1),(SHUT-.03,1),(SHUT,.0),(SHUT+.75,.0),(SHUT+.8,1),(END,.9)))
    m.save(out)
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='sound': sound(sys.argv[2])
    else: main()
