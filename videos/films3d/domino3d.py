"""DOMINO: every small thing that ends as a scratch, and where the chain stops."""
from b3d import *
P=R4+'tex/print/'; WORDS=[1,2,3,4,5,6,7,8]
NT=17; G=1.145; H0=.34
Hs=[H0*G**i for i in range(NT)]; Hs[-1]=Hs[-2]*1.18; X=[0.]
for i in range(1,NT): X.append(X[-1]+.52*(Hs[i-1]+Hs[i])/2)
XE=X[-1]; TF=math.radians(70); TC=math.radians(21)
D=[.46*math.sqrt(h/.6) for h in Hs]; ST=[0.]
for i in range(NT-1): ST.append(ST[-1]+D[i]*math.sqrt(TC/TF)*.90)
def ang(i,t):
    k=(t-ST[i])/D[i]
    if k<=0: return 0
    return TF*min(1,k*k) + (.02*math.sin((k-1)*12)*math.exp(-(k-1)*6) if k>1 else 0)
def tile(i,face,body):
    h=Hs[i]; w,d=h*.5,h*.13; o=box(f't{i}',(d,w,h),(0,0,0),body,h*.018); o.data.transform(Matrix.Translation((-d/2,0,h/2)))
    for s in(1,-1):
        p=plane('face',w*.94,h*.955,(0,0,0),(0,0,0),face); p.data.transform(Matrix.Rotation(math.pi/2,4,'X')); p.data.transform(Matrix.Rotation(math.pi/2*s,4,'Z')); p.data.transform(Matrix.Translation((.0006*h if s>0 else -d-.0006*h,0,h/2))); p.parent=o
    o.location=(X[i]+d/2,0,0); return o
CARX=XE+2.25
def scene(car_=True):
    lights(.0001); world((.03,.032,.04),1.); st=stage((.020,.020,.022),.16,9,20,at=(XE*.55,0)); body=mat('tile',(.010,.010,.011),.14,0,Coat_Weight=.8,Coat_Roughness=.04); T=[]
    for i in range(NT):
        k=9 if i==NT-1 else WORDS[i%8 if i<8 else (i-8)%8]; T.append(tile(i,imgmat('f',P+f'tile{k}.png',.22,Coat_Weight=.6,Coat_Roughness=.05,emit=.30),body))
    area('L',(XE*.4,-7,5),(XE*.45,0,.6),3,1500,(1,.88,.74),sy=9); rb=area('R',(XE*.5,6,3.5),(XE*.5,0,.8),1.2,1500,(.50,.68,1.),sy=14); rb.visible_glossy=False; area('top',(XE*.6,0,6.5),(XE*.6,0,0),12,900,sy=1.2); F=None; area('faces',(XE+5,-5.5,3.6),(XE*.5,0,.6),2,900,(1,.93,.84)); area('faces0',(2.6,-2.6,1.5),(0,0,.2),.9,46,(1,.90,.78))
    if car_:
        e,ms=car('concept'); dress(ms,(.42,.012,.020),(.012,.012,.014),.24); e.location=(CARX,.15,0); area('c',(CARX-.5,-5,3.2),(CARX,0,.5),3,520,(1,.94,.86),sy=.7); F=[]
        for m in paints(ms):
            n=N(m); d=n.vm('DISTANCE',n.pos(),(CARX-.95,.0,.9)); r=n.val(-1.); g=n.val(0.); F.append((r,g)); n.over(n.ss(n.m('ABSOLUTE',n.m('SUBTRACT',d,r)),.10,.01),(1,.9,.7),.3,0.,emit=(1,.9,.72),es=g)
    return dict(c=camera((0,-3,1),(0,0,.3),50,5),T=T,F=F)
def lean(a):
    """no tile passes through the next one: its top corner stops at the neighbour's face"""
    a=list(a)
    for i in range(NT-2,-1,-1):
        d2=Hs[i+1]*.13; b=a[i+1]; gx=X[i+1]+d2/2-X[i]-Hs[i]*.13/2; cb,sb=math.cos(b),math.sin(b)
        out=lambda q:(Hs[i]*math.sin(q)-gx+d2*cb)*cb-(Hs[i]*math.cos(q)-d2*sb)*sb
        if out(a[i])>0:
            lo,hi=0.,a[i]
            for _ in range(24):
                m=(lo+hi)/2
                if out(m)>0: hi=m
                else: lo=m
            a[i]=lo
    return a
def fall(s,t,last=True,tip=0):
    if tip==0 and t<90:
        for o,a in zip(s['T'],lean([ang(i,t) if (i<NT-1 or last) else 0 for i in range(NT)])): o.rotation_euler[1]=a
        return
    cap={NT-2:19,NT-3:39,NT-4:55,NT-5:67}                        # the ones behind a tile that will not fall come to rest against it
    for i,o in enumerate(s['T']): a=ang(i,t) if (i<NT-1 or last) else 0; o.rotation_euler[1]=a if last else min(a,math.radians(cap.get(i,90))+tip*{NT-2:1.,NT-3:.6,NT-4:.35}.get(i,0))
def pa(s,u,t):
    fall(s,(t-2.35)*1.0); r=s.get('peb') or s.setdefault('peb',poly('moon_rock_03',.085)); k=max(0,min(1,t/2.35)); x=-1.25+1.19*k; r.location=(x if t<2.35 else -.055,0,.034+.006*abs(math.sin(k*16))); r.rotation_euler=(0,x*24,0); look(s['c'],(-.72+.24*u,-1.02,.26),(-.02+.10*u,0,.13),(-.02,-.02,.18),lens=44)
def pb(s,u,t):
    q=t*.86+.25; fall(s,q,False); i=0
    while i<NT-1 and ST[i+1]<q: i+=1
    f=i+min(1,max(0,(q-ST[i])/max(.01,(ST[min(i+1,NT-1)]-ST[i])))) if i<NT-1 else NT-1; a=int(min(f,NT-2)); x=X[a]+(X[a+1]-X[a])*(min(f,NT-1)-a); h=H0*G**f; x=lerp(x,XE-.6,sm((u-.86)/.14)*.0); look(s['c'],(x+h*1.9,-h*2.5-.30,h*1.05+.05),(x+h*.42,0,h*.46),(x+h*.3,-h*.2,h*.5),lens=36)
TS=1.45
def pc(s,u,t):
    o=s['T'][-1]; a=.40; th=a*sm(t/TS)**1.4 if t<TS else a*math.exp(-(t-TS)*2.6)*math.cos((t-TS)*3.4); fall(s,99,False,max(0,th)); o.rotation_euler[1]=th; k=t-TS
    for r,g in s['F']: setv(r,k*2.3 if k>0 else -1); setv(g,5*math.exp(-k*1.5) if k>0 else 0)
    look(s['c'],(CARX+1.9-.3*u,-5.6+.3*u,1.05),(XE+1.25,0,1.02),(XE+1.2,-.9,.9),lens=38)
def pd(s,u,t): fall(s,99,False); s['T'][-1].rotation_euler[1]=0; a=.62-.34*u; look(s['c'],(CARX+math.sin(a)*8.2,-math.cos(a)*8.2,1.5),(CARX-.9,0,.62),(CARX,-1.6,.6),lens=46)
SH=dict(a=(3.4,2,9,lambda:scene(False),pa),b=(5.4,2,8,scene,pb),c=(3.8,2,8,scene,pc),d=(4.2,4,10,scene,pd))
if __name__=='__main__':
    if sys.argv[1]=='list': print('chain',round(ST[-1],2),'len',round(XE,2),'last',round(Hs[-1],2))
    main('domino',SH)
