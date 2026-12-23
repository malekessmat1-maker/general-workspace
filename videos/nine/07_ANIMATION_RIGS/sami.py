"""سامي راي, rigged. A drawn figure on a hidden 3D skeleton: every line lives on the body, so front, three-quarter, side and back are the same man.
Units: 1000 = ground to the point of the hat. Body axes: X his left (screen right when he faces us), Y up, Z the way he faces. yaw>0 turns him to screen left, as on the glass.
pose = dict(P0, **changes);  draw(I, pose) with the Ink canvas pushed to his place on the ground: I.push(x,y,sx=pixels per unit)."""
import numpy as np, math
from ink import *
import cv2
P0=dict(yaw=38.,hy=None,ht=5.,hr=0.,bow=0.,lean=0.,dy=0.,pitch=4.,breath=0.,
        L=(64,560,170),R=(20,556,190),hl='grip',hr_='grip',la=0.,ra=0.,lp=(.9,-.55,-.5),rp=(-.9,-.55,-.5),lz=None,rz=None,arms=True,
        fl=(95,0,20),fr=(-95,0,-10),legs='stand',sword=1.,
        eo=(.55,.55),px=0.,py=0.,brow=(0.,0.),bh=0.,tw=0.,es=1.,mouth='X',jaw=0.,mw=1.,ms=0.,smile=0.,hat=1.,hat2=0.,sweat=0.,blush=0.)
D=math.radians; TH,SH_=238.,240.; UA,FA=172.,150.
def rx(p,a): c,s=math.cos(D(a)),math.sin(D(a)); x,y,z=p; return(x,y*c-z*s,y*s+z*c)
class Sk:
    """where every point of him lands on the paper"""
    def __init__(s,P): s.P=P; s.y=P['yaw']; s.hy=s.y if P['hy'] is None else P['hy']; s.hip=505+P['dy']
    def pj(s,p,yaw=None):
        a=D(s.y if yaw is None else yaw); x,y,z=p; X=x*math.cos(a)-z*math.sin(a); Z=x*math.sin(a)+z*math.cos(a); k=D(s.P['pitch']); return np.array([X,-(y*math.cos(k)-Z*math.sin(k)*1.0),Z])
    def up(s,p):
        """the upper body: breath, then the bow from the hips"""
        x,y,z=p; y=y+s.P['dy']; h=y-s.hip; h*=1+.006*s.P['breath']; q=rx((0,h,z),-s.P['bow']) if False else (0,h*math.cos(D(s.P['bow']))-z*math.sin(D(s.P['bow'])),h*math.sin(D(s.P['bow']))+z*math.cos(D(s.P['bow']))); l=D(s.P['lean']); X=x*math.cos(l)+q[1]*math.sin(l); Y=-x*math.sin(l)+q[1]*math.cos(l); return(X,s.hip+Y,q[2])
    def u(s,p): return s.pj(s.up(p))
RING=[(500,128,98,4),(545,124,94,4),(590,130,96,6),(640,142,100,10),(690,152,102,12),(730,150,96,8),(760,128,82,2),(784,92,66,-2),(806,60,52,0)]
def ring(y): Y=[r[0] for r in RING]; return [np.interp(y,Y,[r[i] for r in RING]) for i in(1,2,3)]
def onb(K,y,ph,o=0): a,b,z=ring(y); f=D(ph); return K.u(((a+o)*math.sin(f),y,z+(b+o)*math.cos(f)))
def curve(I,K,pts,w,col=INK,o=1,**k):
    """a brush line lying on the cloth, only where we can see it"""
    q=[]; 
    for i in range(len(pts)-1):
        for u in np.linspace(0,1,7,endpoint=False): q.append((pts[i][0]*(1-u)+pts[i+1][0]*u,pts[i][1]*(1-u)+pts[i+1][1]*u))
    q.append(pts[-1]); run=[]; R=[]
    for y,ph in q:
        d=(ph+(-K.y)+540)%360-180; vis=abs(d)<84; r=onb(K,y,ph,o)
        if vis: run.append(tuple(r[:2]))
        elif run: R.append(run); run=[]
    if run: R.append(run)
    for r in R:
        if len(r)>3: I.stroke(r[::3]+([r[-1]] if (len(r)-1)%3 else []),w,col,**k)
    return I
def hull(P): return cv2.convexHull(np.array([p[:2] for p in P],np.float32)).reshape(-1,2)
def rs(P,n=16):
    """a closed outline, evenly pointed"""
    P=np.array(P,float); Q=np.r_[P,P[:1]]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T))]; t=np.linspace(0,d[-1],n,endpoint=False); return np.c_[np.interp(t,d,Q[:,0]),np.interp(t,d,Q[:,1])]
def ik(a,c,l1,l2,pole):
    a,c=np.array(a,float),np.array(c,float); v=c-a; d=np.linalg.norm(v); m=(l1+l2)*.999
    if d>m: c=a+v*m/d; v=c-a; d=m
    d=max(d,abs(l1-l2)+1); x=(l1*l1-l2*l2+d*d)/(2*d); h=math.sqrt(max(0,l1*l1-x*x)); u=v/d; p=np.array(pole,float); p=p-u*(p@u); p/=max(1e-6,np.linalg.norm(p)); return a+u*x+p*h,c
FING=((46,-19,41,-9),(49,-7,47,-2),(48,6,43,5),(43,18,33,13))
def hand(I,kind,at,ang,s=1.,flip=1,hold=None):
    """wrist at the origin, fingers along x, thumb on the upper side"""
    with I.push(at[0],at[1],ang,s,s*flip):
        L=[([(2,0),(22,0),(38,0)],44)]; up={'fist':(),'grip':(),'1':(0,),'2':(0,1),'3':(0,1,2),'4':(0,1,2,3),'5':(0,1,2,3),'open':(0,1,2,3),'flat':(0,1,2,3),'point':(0,),'phone':(),'relax':(0,1,2,3),'pinch':(1,2,3)}[kind]; T={'5':(-62,42),'open':(-58,40),'flat':(-16,34),'relax':(-34,32),'point':(-20,26),'phone':(-46,30),'pinch':(-6,40)}.get(kind)
        sp={'flat':.15,'relax':.4,'5':1.55,'open':1.7,'4':1.1,'3':1.2,'2':1.6,'pinch':1.3}.get(kind,1.); fold=[]
        for i,(x,y,l,a) in enumerate(FING):
            if i in up:
                a=D(a*sp); l*=1.05 if kind!='relax' else .95; c=.35 if kind=='relax' else 0.; e=(x+l*math.cos(a+c),y+l*math.sin(a+c)); m=(x+l*.5*math.cos(a),y+l*.5*math.sin(a)); L.append(([(x-12,y*.86),m,e],13.5))
            else: fold.append((x,y)); L.append(([(x-14,y*.9),(x+3,y)],15))
        if T: a=D(T[0]); L.append(([(10,-14),(10+T[1]*.55*math.cos(a),-16+T[1]*.55*math.sin(a)),(12+T[1]*math.cos(a*.9),-17+T[1]*math.sin(a*.9))],14))
        if hold and kind=='phone': hold(I)
        I.part('hand'+kind).lines(L,PAPER,7)
        for x,y in fold: I.stroke([(x+8,y-6),(x-6,y-6.5),(x-15,y-5.5)],3.4,a=.7,b=.2); 
        if not T: I.lines([([(12,-13),(30,-9),(44,-2)],13)],PAPER,4.5)
        elif kind in('open','5'): I.stroke([(14,4),(26,-4),(34,-14)],3,a=.2,b=.4)
    return I
def limb(I,a,b,w0,w1,w2=None,drop=0):
    """outline of a sleeve from a to b"""
    a,b=np.array(a[:2]),np.array(b[:2]); v=b-a; d=max(1e-3,np.hypot(*v)); u=v/d; n=np.array([-u[1],u[0]]); w2=w2 or w1; m=(a+b)/2; g=np.array([0,drop]); sg=1 if n[1]>0 else -1
    return [tuple(a-u*w0*.55),tuple(a-u*w0*.25+n*w0*.86),tuple(a+u*d*.28+n*w0*1.02+(g*.3 if sg>0 else 0)),tuple(m+n*w1+(g*.7 if sg>0 else 0)),tuple(b+n*w2+(g if sg>0 else 0)),(*(b+u*w2*.22+g*.5),),tuple(b-n*w2+(g if sg<0 else 0)),tuple(m-n*w1+(g*.7 if sg<0 else 0)),tuple(a+u*d*.28-n*w0*1.02),tuple(a-u*w0*.25-n*w0*.86)]
def arm(I,K,side,part='all'):
    P=K.P; sg=1 if side=='L' else -1; sh=np.array(K.up((sg*118,738,0))); tgt=P[side]; tgt=np.array(tgt if tgt[1]<=-900 else (tgt[0],tgt[1]+P['dy'],tgt[2]) if P['legs']=='seiza' and tgt[1]<500 else K.up(tgt),float); el,w=ik(sh,tgt,UA,FA,rot_pole(K,P['lp' if sg>0 else 'rp'])); s2,e2,w2=K.pj(sh),K.pj(el),K.pj(w)
    I.part('arm'+side); f=w2[:2]-e2[:2]; fl=max(1e-3,np.hypot(*f)); u=f/fl; n=np.array([-u[1],u[0]]); ang=math.degrees(math.atan2(f[1],f[0]))+P['la' if sg>0 else 'ra']; ang=P.get('ang'+side,ang) if P.get('ang'+side) is not None else ang; kind=P['hl' if sg>0 else 'hr_']; thumb=-1 if (ang+360)%360>90 and (ang+360)%360<270 else 1
    flip=P.get('flipL' if sg>0 else 'flipR') or thumb
    hand(I,kind,w2[:2]-u*4,ang,1.,flip,P.get('hold'+side))
    A,B=e2[:2]-u*10,w2[:2]+u*4; I.part('fore'+side).fill([tuple(A+u*4+n*13),tuple(A+u*min(34,fl*.3)+n*33),tuple(A+u*fl*.5+n*35),tuple(B+n*25),tuple(B+u*4),tuple(B-n*25),tuple(A+u*fl*.5-n*34),tuple(A+u*min(34,fl*.3)-n*33),tuple(A+u*4-n*13)],PAPER,8)
    if fl>40:
        for k,(o,a,b) in enumerate(((-20,.30,.96),(-9,.36,.9),(4,.34,1.),(16,.30,.94))):
            if k==0:
                for j in range(4): I.stroke([tuple(A+u*fl*(a+(b-a)*(j+.12)/4)+n*o),tuple(A+u*fl*(a+(b-a)*(j+.78)/4)+n*o*.92)],5,a=.6,b=.5)
            else: I.stroke([tuple(A+u*fl*a+n*o),tuple(A+u*fl*(a+b)/2+n*o*.96),tuple(A+u*fl*b+n*o*.80)],5.5,a=.3,b=.3)
    I.part('slv'+side); dr=16; Q=limb(I,s2,e2,50,60,60,dr); I.fill(Q,PAPER,9); a,b=s2[:2],e2[:2]; nk,ch=K.u((sg*62,797,0))[:2],K.u((sg*70,700,40 if abs((K.y+180)%360-180)<90 else -40))[:2]; o_=np.array([np.sign(s2[0]-nk[0]) or 1,0]); I.fill([tuple(nk+(0,1)),tuple((nk+a)/2+o_*6+(0,-22)),tuple(a+o_*22+(0,-41)),tuple(a+o_*30+(0,-8)),tuple(a+o_*2+(0,34)),tuple(ch)],PAPER); v=b-a; d=max(1e-3,np.hypot(*v)); uu=v/d; n_=np.array([-uu[1],uu[0]]); n_=n_ if n_@(o_+(0,-1))>0 else -n_; hang=max(0.,uu[1]); S_=[tuple(nk+(0,-3)),tuple((nk+a)/2+o_*7+(0,-27)),tuple(a+o_*24+(0,-44)),tuple(a+o_*(38+6*hang)+(0,-24)) if hang>.35 else tuple(a+uu*18+n_*50),tuple(a+uu*d*.30+n_*54),tuple(a+uu*d*.46+n_*57)]; S_=S_[:2]+S_[3:] if (np.array(S_[3])-np.array(S_[2]))@o_<0 else S_; I.fill([(*S_[0],'c'),*S_[1:-1],(*S_[-1],'c'),(*(a+uu*d*.5),'c'),(*a,'c')],PAPER); I.stroke(S_,10.5,a=.75,b=.25,peak=.62); I.stroke([tuple(ch*.3+a*.7+(0,30)),tuple(ch*.45+a*.55+(0,-2)),tuple(ch*.2+a*.8+(0,-24))],8,a=.9,b=.05,peak=.2); v=b-a; d=max(1e-3,np.hypot(*v)); uu=v/d; nn=np.array([-uu[1],uu[0]]); nn=nn if nn[1]>0 or (abs(nn[1])<.2 and nn[0]*sg>0) else -nn; q=lambda t,o:tuple(a+uu*d*t+nn*o)
    if d>70:
        for t0,o0,t1,o1,w_ in((.42,46,.62,14,15),(.62,58,.80,20,17),(.82,60,.93,22,16),(.55,-44,.72,-20,10),(.88,-46,.96,-12,12)): I.stroke([q(t0,o0),q((t0+t1)/2+.03,(o0+o1)/2+4),q(t1,o1)],w_,a=.1,b=.15,peak=.35)
        I.stroke([q(1.02,52),q(1.10,6),q(1.02,-48)],11,a=.4,b=.4,peak=.5)
    return I
def rot_pole(K,p): return np.array(p,float)*np.array([1,1,1])
_r=np.random.default_rng(7); STRAW=[]
for A0,A1,q0 in((-58,-5,.36),(1,50,.24)):
    n=11
    for i in range(n):
        a0,a1=A0+(A1-A0)*(i+.06)/n,A0+(A1-A0)*(i+.94)/n; top=q0+_r.uniform(0,.12)+(.10 if i in(0,n-1) else 0); cu=sorted([top,.97]+[top+(1-top)*(k+.5+_r.uniform(-.22,.22))/4 for k in range(4) if _r.random()<.86])
        for u,v in zip(cu,cu[1:]):
            if v-u>.05: STRAW.append((a0,a1,u+_r.uniform(0,.012),v-.018,i*20+int(u*99)))
DASH=[(70,.45,.50),(84,.62,.68),(96,.74,.78),(112,.55,.60),(128,.80,.86),(150,.66,.72),(-84,.7,.75),(-110,.55,.62),(178,.5,.58),(-150,.74,.8)]
def hat(I,c,yaw,tilt,roll,R=196.,H=128.,pitch=4.,face=True,part='both'):
    """the straw cone, turned as a real cone; c = middle of its rim on the paper, tilt>0 dips the front"""
    ty,tr=D(tilt),D(roll); H*=1+.55*max(0.,math.sin(ty)); cy,sy=math.cos(D(yaw)),math.sin(D(yaw)); cp,sp=math.cos(D(pitch)),math.sin(D(pitch))
    def T(x,y,z):
        y,z=y*math.cos(ty)-z*math.sin(ty),y*math.sin(ty)+z*math.cos(ty); X=x*cy-z*sy; Z=x*sy+z*cy; Y=y*cp-Z*sp*-1*-1 if False else y*cp-Z*(-sp)*-1; Y=y*cp-Z*sp; Y2=-Y; Z2=y*sp+Z*cp; Xr=X*math.cos(tr)-Y2*math.sin(tr); Yr=X*math.sin(tr)+Y2*math.cos(tr); return np.array([c[0]+Xr,c[1]+Yr,Z2])
    rim=[T(R*math.sin(a),0,R*math.cos(a)) for a in np.linspace(0,2*math.pi,40,endpoint=False)]; o=T(0,0,0); ap=T(0,H,0); nz=(ap-o)[2]                       # nz>0: we look at the top of the hat
    if part in('both','under') and nz<0:
        I.part('under').fill(rs([p[:2] for p in rim],22),INK,3,PAPER)
    if part=='under': return nz
    cap=[T(20*math.sin(a),H-14,20*math.cos(a)) for a in np.linspace(0,2*math.pi,10,endpoint=False)]; Q=hull(rim+cap+[T(0,H-2,0)])
    if nz<0:                                                            # seen from below: only the cone above the near rim
        top=[p for p in rim]; Q=hull(top+cap+[T(0,H-2,0)])
    I.part('hat')
    if nz>=0: I.fill(rs(Q,30),INK)
    else:
        # the cone behind, then the dark inside with a pale rim in front of it
        I.fill(rs(Q,30),INK); 
    def on(a,u): a=D(a); return T(R*u*math.sin(a),H*(1-u),R*u*math.cos(a))
    sl=math.hypot(R,H); nv=lambda a:(lambda p,q:(q-p)[2])(T(0,0,0),T(H/sl*math.sin(D(a)),R/sl,H/sl*math.cos(D(a))))
    for a0,a1,u,v,i in STRAW:
        if nv((a0+a1)/2)>.06:
            p=[on(a0,u),on(a1,u),on(a1,v),on(a0,v)]; m=(p[0]+p[1])/2; I.fill([tuple((p[0]*.4+m*.6)[:2]),tuple((p[1]*.4+m*.6)[:2]),tuple(((p[1]+p[2])/2)[:2]),tuple(p[2][:2]),tuple(p[3][:2]),tuple(((p[0]+p[3])/2)[:2])],PAPER,id_=5000+i)
    for a,u,v in DASH:
        if nv(a)>.12: I.stroke([tuple(on(a-3,u)[:2]),tuple(on(a+3,v)[:2])],4.5,PAPER,a=.6,b=.5)
    if nz<0:
        F=[T(R*math.sin(a),0,R*math.cos(a)) for a in np.linspace(0,2*math.pi,40,endpoint=False)]; I.part('in').fill(rs([p[:2] for p in F],24),INK); I.stroke([tuple(p[:2]) for p in sorted(F,key=lambda p:p[0]) if p[2]>o[2]][::2],4.5,PAPER,a=.2,b=.2,peak=.5)
    return nz
MOUTH=dict(X=(.62,.0,0),M=(.50,.0,0),A=(.80,1.,0),E=(1.12,.52,1),S=(1.,.34,2),O=(.58,.90,0),U=(.40,.50,0),F=(.84,.26,1),L=(.88,.56,3),K=(.90,.50,0))
def face(I,K,c,yaw,part='all'):
    """under the hat only shade and two brush eyes; the white scarf is wound over his mouth, and the mouth is a crease of ink on the cloth. Everything he feels is here and in the angle of the hat"""
    P=K.P; r=58.; ya=D(yaw); sy,cy=math.sin(ya),math.cos(ya)
    def q(az,y,k=1.): a=D(az); x,z=r*k*math.sin(a),r*k*math.cos(a); return x*cy-z*sy,y,(x*sy+z*cy)/r/k
    with I.push(c[0],c[1],P['hr']):
        jd=P['jaw']*(9 if P['mouth'] in 'AOKL' else 4); I.part('head').fill(rs([(-r*math.cos(a)*(1. if math.sin(a)<.2 else .95),r*1.2*math.sin(a)) for a in np.linspace(0,2*math.pi,20,endpoint=False)],16),INK)
        for i,(az,sg) in enumerate(((-27,-1),(27,1))):
            x,y,z=q(az,1.,1-.15*abs(sy))
            if z<.24: continue
            fx=max(.34,min(1.,z*1.08)); op=P['eo'][i]; w=26*P['es']*fx; h=22*P['es']*op; br=P['brow'][i]*(-sg); tw=P['tw'] if i==1 else 0; I.part('eye'+str(i))
            with I.push(x+tw,y-P['bh']*6,br*18):
                if op<.10: I.stroke([(-w,1),(0,4.5),(w,1)],5.4,PAPER,a=.3,b=.3,peak=.5); continue
                if P['smile']>.6: I.stroke([(-w,5),(0,-9),(w,5)],7,PAPER,a=.3,b=.3,peak=.5); continue
                lid=max(0.,1-op); I.fill([(-w,h*.10,'c'),(-w*.62,-h*(.80-.30*lid)),(0,-h*(1.-.36*lid)),(w*.62,-h*(.80-.30*lid)),(w,h*.10,'c'),(w*.6,h*.74),(0,h*.98),(-w*.6,h*.74)],PAPER)
                pr=min(8.4*P['es'],h*.80) if op<1.05 else 5.6; I.dot(P['px']*w*.52,P['py']*h*.42,pr*fx**.5,INK,pr)
        # the scarf: across the bridge of the nose, round the jaw, down into the collar
        I.part('scarf'); top=lambda az:30.+7*math.sin(D(az))**2-9*math.cos(D(az))**3; vis=[az for az in range(-96,97,16) if q(az,0)[2]>-.06]; T=[q(az,top(az),1.05)[:2] for az in vis]; T=sorted(T); front=len(vis)>2
        if front and abs((yaw+180)%360-180)<128:
            xl,xr=min(-r*1.02,T[0][0]) if abs(sy)<.5 or sy<0 else T[0][0],max(r*1.02,T[-1][0]) if abs(sy)<.5 or sy>0 else T[-1][0]
            if sy>=.5: T=T+[(r*.98,40)]
            if sy<=-.5: T=[(-r*.98,40)]+T
            I.fill([(*T[0],'c')]+T[1:-1]+[(*T[-1],'c'),(T[-1][0]*.98,62),(T[-1][0]*.72-sy*5,84+jd),(-sy*10,94+jd),(T[0][0]*.72-sy*5,84+jd),(T[0][0]*.98,62)],PAPER,7.5)
            for a0,y0,a1,y1,w_ in((-60,40,-34,58,6),(62,38,36,60,7),(74,54,44,74,8),(-72,58,-42,76,6),(16,24,30,34,5)):
                p0,p1=q(a0,y0,1.04),q(a1,y1+jd*.6,1.04)
                if p0[2]>.1 and p1[2]>.1: I.stroke([p0[:2],((p0[0]+p1[0])/2,(p0[1]+p1[1])/2+3),p1[:2]],w_,a=.15,b=.1,peak=.35)
            x,y,z=q(0,62.,1.0)
            if z>.10:
                fx=max(.40,z); wd,op,te=MOUTH[P['mouth']]; j=op*(.40+.60*P['jaw']); w=22*wd*P['mw']*fx; h=19*j; sm_=P['smile']*7+P['ms']*4; I.part('mouth')
                with I.push(x,y+h*.45):
                    if h<2.4: I.stroke([(-w,-sm_),(0,1.6+sm_*.4),(w,-sm_)],6,a=.35,b=.35,peak=.5)
                    else:
                        I.fill([(-w,-sm_*.4),(-w*.52,-h*.74),(w*.52,-h*.74),(w,-sm_*.4),(w*.56,h*.88),(-w*.56,h*.88)],INK)
                        if te in(1,2) and h>4: I.fill([(-w*.66,-h*.44,'c'),(0,-h*.54),(w*.66,-h*.44,'c'),(w*.6,-h*.04,'c'),(-w*.6,-h*.04,'c')],PAPER)
                        pass                                              # nothing red in there: it is cloth moving, not lips
        elif abs((yaw+180)%360-180)>=128:
            I.fill([(-r*1.0,34,'c'),(-r*.4,40),(r*.4,40),(r*1.0,34,'c'),(r*1.04,66),(r*.98,96),(0,104),(-r*.98,96),(-r*1.04,66)],PAPER,7.5); [I.stroke([(-r*.9*u,y0),(0,y0+9),(r*.9*u,y0-4)],6,a=.1,b=.1) for y0,u in((58,.9),(78,.6))]
    return I
def sword(I,K,front=None):
    a,b=K.pj((118,560+K.P['dy'],250)),K.pj((132,430+K.P['dy'],-470)); g=a+(b-a)*.20; I.part('sword'); a,b,g=a[:2],b[:2],g[:2]; v=b-a; d=np.hypot(*v)
    if d<60: I.dot(*a,17,INK); I.dot(*a,11,PAPER); return I
    u=v/d; n=np.array([-u[1],u[0]]); n=n if n[1]>0 else -n; q=lambda p,s,o:tuple(p+u*s+n*o); l=np.hypot(*(b-g)); I.fill([q(g,0,-17),q(g,l*.5,-16),q(b,-26,-12),q(b,0,0),q(b,-20,14),q(g,l*.5,17),q(g,0,17)],INK); I.fill([q(g,l*.18,-10),q(g,l*.5,-10.5),q(b,-40,-7),q(b,-14,-1),q(b,-60,0),q(g,l*.5,-1),q(g,l*.18,-2)],PAPER)
    I.fill([q(a,0,-10),q(g,-6,-12),q(g,-6,12),q(a,0,10)],PAPER,7); L=np.hypot(*(g-a)); [I.stroke([q(a,s,-8),q(a,s+8,8)],6,a=.8,b=.8) for s in np.arange(12,L-14,15)] if L>30 else 0; I.fill([q(g,-5,-24),q(g,5,-24),q(g,5,24),q(g,-5,24)],PAPER,6); I.dot(*a,17,INK); I.dot(*a,11,PAPER); return I
def leg(I,K,sg,far):
    P=K.P; h=np.array((sg*58,490+P['dy'],0.)); f=np.array(P['fl' if sg>0 else 'fr'],float); an=f+np.array((0,52,0)); kn,an=ik(h,an,TH,SH_*.88,(sg*.28,0,1)); H2,K2,A2=(K.pj(p)[:2] for p in(h,kn,an)); I.part('leg%d'%sg); out=1 if K.pj((sg*60,0,0))[0]-K.pj((0,0,0))[0]>=0 else -1
    # the foot: wrapped ankle, sandal
    toe=K.pj(an+np.array((sg*10,-44,96))); heel=K.pj(an+np.array((0,-46,-34))); t2,h2=toe[:2],heel[:2]; m=A2; front=abs(t2[0]-h2[0])<52
    if front: I.fill([(m[0]-27,m[1]-26),(m[0]+27,m[1]-26),(m[0]+30,m[1]+16),(m[0]+37+sg*3,m[1]+44),(m[0]+18,m[1]+58),(m[0]-18,m[1]+58),(m[0]-37+sg*3,m[1]+44),(m[0]-30,m[1]+16)],PAPER,8); (I.stroke([(m[0]-32,m[1]+48),(m[0]+sg*2,m[1]+22),(m[0]+32,m[1]+48)],6.5,a=.7,b=.7) if toe[2]>heel[2] else I.stroke([(m[0]-20,m[1]+34),(m[0],m[1]+40),(m[0]+20,m[1]+34)],5.5,a=.6,b=.6))
    else:
        s=1 if t2[0]>h2[0] else -1; I.fill([(m[0]-s*24,m[1]-26),(m[0]+s*24,m[1]-26),(m[0]+s*30,m[1]+4),(t2[0]-s*6,t2[1]-26),(t2[0]+s*10,t2[1]-6),(t2[0],t2[1]+10),(h2[0],h2[1]+10),(h2[0]-s*6,h2[1]-12)],PAPER,8); I.stroke([(m[0]+s*4,t2[1]+4),(m[0]+s*30,m[1]+10),(t2[0]-s*12,t2[1]+2)],6.5,a=.7,b=.7); I.stroke([(h2[0]-s*6,h2[1]+10),(t2[0]+s*6,t2[1]+10)],7,a=.6,b=.6)
    for o in(-14,0): I.stroke([(m[0]-26,m[1]-6+o),(m[0],m[1]+o),(m[0]+26,m[1]-6+o)],5.5,a=.6,b=.6)
    # cloth
    v1=K2-H2; v2=A2-K2; n1=np.array([-v1[1],v1[0]])/max(1,np.hypot(*v1)); n2=np.array([-v2[1],v2[0]])/max(1,np.hypot(*v2)); n1=n1*out*(1 if n1[0]>=0 else -1); n2=n2*out*(1 if n2[0]>=0 else -1); nk=(n1+n2)/2; b=A2-v2/max(1,np.hypot(*v2))*4
    w=(74,88,104); I.fill([tuple(H2+n1*w[0]*.9),tuple(K2+nk*w[1]*.86),tuple(b+n2*w[2]*.72),tuple(b+n2*w[2]*.1+(0,9)),tuple(b-n2*w[2]*.62),tuple(K2-nk*w[1]*.8),tuple(H2-n1*w[0]*.8)],INK,3)
    if not far: I.fill([tuple(H2+n1*58+v1*.10),tuple(K2+nk*70-v1*.08),tuple(b+n2*66),tuple(b+n2*30+(0,7)),tuple(b+n2*2)+('c',),tuple(K2+nk*12+v2*.12),tuple(K2+nk*2-v1*.10),tuple(H2+n1*4+v1*.34)],PAPER,8); I.stroke([tuple(b+n2*38),tuple(b+n2*34-v2*.22),tuple(b+n2*26-v2*.42)],10,a=1.,b=0.,peak=.05)
    for o,a0,w_ in((-22,.30,7),(-44,.46,9)): I.stroke([tuple(b+n2*o-v2*.02),tuple(b+n2*o*.9-v2*.34),tuple(b+n2*o*.7-v2*(.9 if o>-30 else .66))],w_,PAPER,a=1.,b=0.,peak=.05)
    return I
def seiza(I,K):
    """kneeling, back like a ruler: folded legs under him"""
    dy=K.P['dy']; I.part('seiza'); c=[]; hp=505+dy
    back=[K.pj((x,y,z)) for x,y,z in((-120,hp-10,-60),(120,hp-10,-60),(-150,8,-150),(150,8,-150),(-150,60,-120),(150,60,-120))]; leg_=lambda s:[K.pj((s*78+62*math.sin(a)*1.0,52+44*math.cos(a),190)) for a in np.linspace(0,2*math.pi,10,endpoint=False)]+[K.pj((s*84+58*math.sin(a),hp-52+48*math.cos(a),10)) for a in np.linspace(0,2*math.pi,10,endpoint=False)]+[K.pj((s*150,6,-60)),K.pj((s*40,6,-60)),K.pj((s*128,6,170)),K.pj((s*30,6,180))]
    I.fill(rs(hull(back+leg_(1)+leg_(-1)),22),INK,2); order=(1,-1) if K.y<0 else (-1,1)
    for s in order:
        P=leg_(s); I.fill(rs(hull(P),18),INK,3); kn=K.pj((s*80,58,190)); W=[K.pj((s*82+58*math.sin(a),56+42*math.cos(a),188)) for a in np.linspace(0,2*math.pi,12,endpoint=False)]+[K.pj((s*118,hp-60,40)),K.pj((s*60,hp-44,60))]; I.fill(rs(hull(W),16),PAPER,8)
        q=lambda x,y,z:tuple(K.pj((s*x,y,z))[:2]); I.stroke([q(70,hp-60,70),q(76,(hp+40)/2,130),q(66,76,190)],11,a=.1,b=.3); I.stroke([q(104,hp-74,60),q(108,(hp+20)/2,130),q(104,80,186)],8,a=.1,b=.2); I.stroke([q(40,40,196),q(76,30,206),q(116,40,190)],7,a=.2,b=.2,peak=.5)
    return I
def flaps(I,K):
    hp=505+K.P['dy']; I.part('flap'); a,b=150,116
    def g(ph,y,o=0): f=D(ph); return tuple(K.pj(((a+o)*math.sin(f),hp-505+y,(b+o)*math.cos(f)+4))[:2])
    for s in(-1,1):
        mid=(s*48-K.y+540)%360-180
        if abs(mid)>88: continue
        I.fill([g(s*14,512)+('c',),g(s*44,520),g(s*78,506)+('c',),g(s*86,440,8),g(s*88,372,22)+('c',),g(s*62,352,26),g(s*30,372,24)+('c',),g(s*34,420,10),g(s*20,462,4)],PAPER,7); I.stroke([g(s*46,500),g(s*50,440,8),g(s*58,376,22)],12,a=.1,b=.7,peak=.8); I.stroke([g(s*66,498),g(s*70,450,8)],8,a=.3,b=.1)
def torso(I,K):
    P=K.P; I.part('torso'); L=[]; Y=np.linspace(500,800,10)
    a,b=K.u((0,500,4))[:2],K.u((0,800,0))[:2]; v=b-a; d=np.hypot(*v)
    if d>150:
        n=np.array([-v[1],v[0]])/d; l,r=[],[]
        for y in np.linspace(498,804,9): p=np.array([onb(K,y,f)[:2] for f in range(0,360,12)]); q=p@n; l.append(tuple(p[q.argmin()])); r.append(tuple(p[q.argmax()]))
        I.fill([l[0]+('c',)]+l[1:]+r[1:][::-1]+[r[0]+('c',)],PAPER,9)
    else:
        for y0,y1 in zip(Y,Y[1:]): L.append(rs(hull([onb(K,y,f) for y in(y0-3,y1+3) for f in range(0,360,20)]),14))
        I.union(L,PAPER,9)
    I.part('cloth')
    # the open collar: a pale scarf, dark edge of the left lapel over the right
    for pts,w in(([(800,38),(752,22),(700,2),(640,-18),(588,-34),(566,-40)],15),([(800,-38),(760,-26),(716,-10),(694,0)],13),([(792,62),(742,46),(690,28),(630,8),(572,-12)],7.5),([(790,-62),(752,-50),(706,-34),(672,-16)],7.5)): curve(I,K,pts,w,a=.55,b=.6)
    for pts,w in(([(742,96),(700,90),(650,86)],9),([(700,58),(660,52),(628,46)],13),([(655,70),(612,60),(574,50)],19),([(620,34),(596,28),(572,20)],14),([(742,-92),(704,-84),(664,-82)],9),([(690,-62),(648,-54),(606,-44)],17),([(640,-80),(604,-66),(570,-56)],18),([(740,150),(690,146),(640,142)],10),([(680,180),(620,178),(572,176)],15),([(700,-150),(650,-146),(600,-140)],12),([(660,120),(610,116),(570,110)],13),([(640,-118),(600,-112),(566,-104)],14)): curve(I,K,pts,w,a=.1,b=.2,peak=.45)
def sash(I,K):
    I.part('sash'); L=[rs(hull([onb(K,y,f,6) for y in(y0,y1) for f in range(0,360,20)]),14) for y0,y1 in((498,528),(524,566))]; I.union(L,INK,3)
    for pts,w in(([(528,-64),(518,-20),(522,30)],7),([(540,10),(536,50),(546,84)],9),([(512,40),(516,70),(528,100)],8),([(552,-60),(548,-30),(550,0)],6),([(530,150),(520,180),(528,210)],8)): curve(I,K,pts,w,PAPER,7,a=.05,b=.05,peak=.5)
def head(I,K,under=True):
    P=K.P; c=K.u((0,858,8+10*math.sin(D(P['bow'])))); up=K.up((0,1,0)); tilt=(P['ht']+P['bow']*.8)*(1-.52*abs(math.sin(D(K.hy)))); tilt=min(tilt,24.) if P['bow']>12 else tilt; hc=K.u((0,914,4)); hc2=hc[:2]+np.array([math.sin(D(P['hr']))*30,0])
    # neck and scarf
    I.part('neck'); n=[onb(K,y,f,3) for y in(778,816) for f in range(0,360,24)]; I.fill(rs(hull(n),14),PAPER); e=lambda y,k:sorted([onb(K,y,f,3)[:2] for f in range(0,360,15)],key=lambda p:p[0])[k]
    for k in(0,-1): I.stroke([tuple(e(782,k)),tuple(e(800,k)),tuple(e(818,k))],8,a=.7,b=.7)
    if P['hat']>0: nz=hat(I,hc2,K.hy,tilt,P['hr'],pitch=P['pitch'],part='under') if tilt+P['pitch']<0 else 1
    face(I,K,c[:2],K.hy)
    if P['hat']>0: hat(I,hc2,K.hy,tilt,P['hr'],pitch=P['pitch']) if tilt+P['pitch']>=0 else hatback(I,hc2,K,tilt)
    elif P['hat2']>0: hat(I,(hc2[0],hc2[1]-14),K.hy,max(tilt,4),P['hr'],R=104,H=74,pitch=P['pitch'])
def hatback(I,hc2,K,tilt): return hat(I,(hc2[0],hc2[1]),K.hy,tilt,K.P['hr'],pitch=K.P['pitch'])
def draw(I,P):
    K=Sk(P); y=K.y; far=-1 if y>=0 else 1; b=abs((y+180)%360-180); near=-far
    back=K.pj((118,0,0))[2]<0 or b>120
    if back and P['sword']: sword(I,K)
    arms={'L':1,'R':-1}; first=[s for s in arms if P['arms'] and (b>125 or b>58 and arms[s]==far or P.get('behind'+s))]; [arm(I,K,s) for s in first]
    if P['legs']=='stand': leg(I,K,far,b>52); mid(I,K); leg(I,K,near,False)
    elif P['legs']=='seiza': seiza(I,K)
    torso(I,K); sash(I,K)
    if P['legs']=='stand': flaps(I,K)
    if not back and P['sword']: sword(I,K)
    if b>120: head(I,K)
    rest=[s for s in('LR' if y<0 else 'RL') if P['arms'] and s not in first]; order=P.get('over')
    if order=='head': [arm(I,K,s) for s in rest]; head(I,K)
    else:
        low=[s for s in rest if P[s][1]<700]; [arm(I,K,s) for s in low]
        if b<=120: head(I,K)
        [arm(I,K,s) for s in rest if s not in low]
    return K
def mid(I,K):
    """the dark skirt between the legs"""
    P=K.P; f=lambda k:np.array(P[k],float); a,b=f('fl'),f('fr'); I.part('mid'); q=[K.pj((-110,500+P['dy'],0)),K.pj((110,500+P['dy'],0)),K.pj((0,500+P['dy'],80)),K.pj((0,500+P['dy'],-80)),K.pj(a+(0,120,-20)),K.pj(b+(0,120,-20)),K.pj((a+b)/2+(0,96,0))]; I.fill(rs(hull(q),18),INK,2); c=(q[4]+q[5])[:2]/2; t=q[2][:2]
    for o in(-.22,.16): x=c[0]+(q[4]-q[5])[0]*o; I.stroke([(x,c[1]-4),(x*.7+t[0]*.3,c[1]*.7+t[1]*.3),(x*.42+t[0]*.58,c[1]*.42+t[1]*.58)],9,PAPER,a=1.,b=0.,peak=.05)
if __name__=='__main__':
    import sys; S='/tmp/claude-0/s/984406924327/scratchpad/'; Ws=[('front',dict(yaw=0)),('3/4',dict(yaw=38,ht=20)),('side',dict(yaw=88)),('back',dict(yaw=180)),('seiza',dict(yaw=25,legs='seiza',dy=-352,hl='flat',hr_='flat',L=(70,470,150),R=(-70,470,150))),('stance',dict(yaw=40,ht=26,dy=-70,fl=(210,0,-40),fr=(-190,0,120)))]
    I=Ink(300*len(Ws)*2//2*2//2+0 or 1,620); I=Ink(330*len(Ws),620)
    for i,(n,k) in enumerate(Ws):
        with I.push(165+330*i,585,sx=.54): draw(I,dict(P0,**k))
    bg=np.full((620,330*len(Ws),3),(150,170,178),np.uint8); cv2.imwrite(S+'rig.jpg',over(bg,I.a))
