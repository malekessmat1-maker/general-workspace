"""Everybody else in سامي راي, in the same ink: Hamada, Am Ragab, the aunt, the children, people in the street, the cat, the fly, the props.
Same units as sami.py (1000 = his height with the hat). Each takes an Ink canvas already pushed to a place on the ground (or, for busts, to the chin)."""
import numpy as np, math
from ink import *
from sami import hand,rs,hull,ik,D,MOUTH,limb
import cv2
SKIN=PAPER; GREY=(150,146,140); PINK=(150,140,214); TEA=(28,40,168)
F0=dict(eo=(1.,1.),px=0.,py=0.,brow=(0.,0.),bh=0.,mouth='X',jaw=0.,smile=0.,hr=0.,turn=0.)
def eyes(I,P,dx,y,s,glass=0,lash=False,thick=9,iris=INK):
    t=P['turn']
    for i,sg in enumerate((-1,1)):
        x=sg*dx*(1-.12*abs(t))+t*dx*.55; k=1-(.28*abs(t) if sg*t>0 else 0); op=P['eo'][i]; I.part('e%d'%i); r=s*k; br=P['brow'][i]*-sg
        if glass: I.dot(x,y,glass*k+5,INK,glass+5); I.dot(x,y,glass*k-2,PAPER,glass-2)
        if op<.12: I.stroke([(x-r,y),(x,y+r*.35),(x+r,y)],5.5,a=.4,b=.4,peak=.5)
        elif P['smile']>.7: I.stroke([(x-r,y+r*.3),(x,y-r*.45),(x+r,y+r*.3)],6.5,a=.4,b=.4,peak=.5)
        else:
            h=s*.98*op; 
            if not glass: I.fill([(x-r,y),(x-r*.6,y-h*.8),(x,y-h),(x+r*.6,y-h*.8),(x+r,y),(x+r*.6,y+h*.8),(x,y+h),(x-r*.6,y+h*.8)],PAPER,4.5)
            I.dot(x+P['px']*r*.5,y+P['py']*h*.45,min(s*.46,h*.9)*k,iris,min(s*.46,h*.9))
            if op<.8: I.stroke([(x-r*1.1,y-h*.75),(x,y-h*1.05),(x+r*1.1,y-h*.75)],6,a=.5,b=.5,peak=.5)
            if lash: [I.stroke([(x+sg*r*.6,y-h*.7),(x+sg*r*(1.2+.2*j),y-h*(1.25-.35*j))],4.5,a=1,b=.1,peak=.1) for j in(0,1)]
        if thick: yb=y-(glass or s)*1.42-P['bh']*12; I.stroke([(x-r*1.25,yb+br*9+3),(x,yb-4),(x+r*1.25,yb-br*9+3)],thick,a=.45,b=.35,peak=.5)
def mouth(I,P,x,y,w0,red=True,tash=None):
    wd,op,te=MOUTH[P['mouth']]; j=op*(.4+.6*P['jaw']); sm_=P['smile']*w0*.42; w=w0*(wd*.75+.25+.12*P['smile']); h=w0*.86*j; I.part('mouth')
    if h<w0*.09: I.stroke([(x-w,y-sm_),(x-w*.4,y+sm_*.30),(x+w*.4,y+sm_*.30),(x+w,y-sm_)],7,a=.5,b=.5,peak=.5); return
    I.fill([(x-w,y-sm_*.8-h*.1),(x-w*.5,y-h*.55),(x+w*.5,y-h*.55),(x+w,y-sm_*.8-h*.1),(x+w*.6,y+h*.85),(x-w*.6,y+h*.85)],INK)
    if te in(1,2) or P['smile']>.4: I.fill([(x-w*.78,y-h*.34-sm_*.3,'c'),(x,y-h*.40),(x+w*.78,y-h*.34-sm_*.3,'c'),(x+w*.66,y+h*.02,'c'),(x-w*.66,y+h*.02,'c')],PAPER)
    if red and h>w0*.3: I.fill([(x-w*.45,y+h*.68),(x-w*.2,y+h*.28),(x+w*.2,y+h*.28),(x+w*.45,y+h*.68)],RED)
def sm_f(I,pts,w=6): I.stroke(pts,w,a=.1,b=.1,peak=.4)
# ------------------------------------------------------------------ Hamada
def hamada_head(I,P,sleep=False):
    """origin at the chin; about 190 tall"""
    t=P['turn']; jd=P['jaw']*8*(P['mouth'] in 'AOKLE')
    with I.push(0,0,P['hr']):
        I.part('neck').fill([(-30,-30),(30,-30),(36,40),(-36,40)],SKIN,8)
        for sg in(-1,1): I.fill([(sg*66-t*16,-96),(sg*88-t*18,-104),(sg*90-t*18,-78),(sg*70-t*16,-60)],SKIN,7)
        I.part('head').fill([(-68,-120),(-52,-160),(0,-172),(52,-160),(68,-120),(66,-70),(46,-20+jd),(0,4+jd),(-46,-20+jd),(-66,-70)],SKIN,9)
        r=np.random.default_rng(3); I.part('beard')                                                  # two days of beard
        for k in range(46):
            x=r.uniform(-50,50); y=-6-abs(r.normal(0,16))+jd*.6-(abs(x)/50)**2*26
            if abs(x-t*20)<30 and y<-22: continue
            I.stroke([(x,y),(x+r.uniform(-2,2),y+6)],3.2,a=.8,b=.4)
        eyes(I,P,29,-98,17.5,thick=13); I.part('nose').stroke([(t*20-6,-92),(t*30+8,-66),(t*26-9,-60)],7.5,a=.3,b=.6,peak=.6)
        mouth(I,P,t*20,-36+jd*.4,29)
        C=[(-62,-132,24),(-60,-158,26),(-40,-180,28),(-12,-194,30),(18,-192,30),(44,-178,28),(62,-154,25),(66,-128,20),(-20,-166,24),(8,-164,24),(34,-160,22),(-42,-152,20)]; I.part('curl')
        for x,y,q in C: I.fill([(x+t*8+q*math.cos(a)*(1+.10*math.sin(a*3+x)),y+q*math.sin(a)) for a in np.linspace(0,6.283,9,endpoint=False)],INK)
        for x,y,q in C[:9]: I.stroke([(x+t*8-q*.5,y+2),(x+t*8,y-q*.52),(x+t*8+q*.5,y-2),(x+t*8+q*.1,y+q*.3)],3.6,PAPER,a=.1,b=.1,peak=.5)
        if P.get('sweat'): I.fill([(58,-150),(66,-134),(58,-126),(50,-134)],PAPER,5)
def hamada_bust(I,P,arms=True):
    """origin at the chin, body goes down 340, or as far as low says"""
    lo=P.get('low',340.); I.part('shirt').fill([(-40,22),(-120,48),(-150,110),(-140,200),(-122,lo,'c'),(122,lo,'c'),(140,200),(150,110),(120,48),(40,22)],RED,9)
    I.stroke([(-96,120),(-104,190),(-98,250)],9,a=.1,b=.1); I.stroke([(100,120),(108,190),(100,250)],9,a=.1,b=.1); I.stroke([(-60,200),(-40,250),(-44,300)],8,a=.1,b=.1)
    I.fill([(-46,14,'c'),(0,74,'c'),(46,14,'c'),(38,34),(0,96,'c'),(-38,34)],PAPER,7)
    for a in(('l',-1),('r',1)):
        pass
    five(I,0,190,86,PAPER)
def five(I,x,y,h,col=PAPER):
    """the Arabic five on his shirt: a drop with its point up, not a round ring"""
    I.part('five'); q=lambda k:[(x-.02*h,y-.62*h*k,'c'),(x+.30*h*k,y-.14*h*k),(x+.42*h*k,y+.18*h*k),(x+.22*h*k,y+.46*h*k),(x-.05*h*k,y+.50*h*k),(x-.34*h*k,y+.36*h*k),(x-.42*h*k,y+.08*h*k),(x-.26*h*k,y-.24*h*k)]
    I.fill(q(1.),col); I.fill([(a+0*h,b+.05*h,*c) for a,b,*c in q(.46)],RED)
def armb(I,a,b,c,kind,col=RED,s=1.,flip=None,hold=None,skin=SKIN,short=True,ang=None):
    """2D arm shoulder a, elbow b, wrist c: short sleeve, bare arm"""
    a,b,c=map(np.array,(a,b,c)); L=[([tuple(a),tuple(a*.45+b*.55),tuple(b)],46),([tuple(b),tuple((b+c)/2),tuple(c)],38)]; I.part('arm').lines(L,skin,8); f=c-b; an=math.degrees(math.atan2(f[1],f[0])) if ang is None else ang; hand(I,kind,tuple(c-f/max(1,np.hypot(*f))*8),an,s*1.12,flip or (-1 if abs((an+180)%360-180)>90 else 1),hold)
    I.part('slv'); e=a+(b-a)*(.52 if short else .98); I.fill(limb(I,a,e,40,44,46,8),col,8)
def hamada_sit(I,P):
    """evening, on the kerb, exactly as Sami sat"""
    I.part('legs'); I.fill([(-150,-6),(-120,-90),(-40,-160),(60,-160),(130,-90),(160,-6)],INK,2); [I.fill([(s*46,-20),(s*56,-86),(s*104,-94),(s*140,-50),(s*128,-8),(s*70,-4)],(70,58,52),7) for s in(-1,1)]; [I.stroke([(s*70,-80),(s*96,-60),(s*120,-24)],7,PAPER,a=.1,b=.1) for s in(-1,1)]
    with I.push(0,-470): hamada_bust(I,P)
    armb(I,(-112,-400),(-150,-262),(-92,-124),'flat'); armb(I,(112,-400),(150,-262),(92,-124),'flat')
    with I.push(0,-470): hamada_head(I,P)
# ------------------------------------------------------------------ عم رجب
def ragab_head(I,P,glasses=True):
    t=P['turn']; jd=P['jaw']*7*(P['mouth'] in 'AOKLE')
    with I.push(0,0,P['hr']):
        I.part('neck').fill([(-28,-26),(28,-26),(34,34),(-34,34)],SKIN,8); [I.fill([(s*62-t*14,-84),(s*86-t*16,-98),(s*88-t*16,-64),(s*66-t*14,-48)],SKIN,7) for s in(-1,1)]
        I.part('head').fill([(-62,-120),(0,-140),(62,-120),(64,-70),(50,-22+jd),(0,2+jd),(-50,-22+jd),(-64,-70)],SKIN,9)
        for s in(-1,1): sm_f(I,[(s*58-t*8,-62),(s*50,-52),(s*46,-40)],5); sm_f(I,[(s*44,-58),(s*38,-44),(s*40,-34)],5)
        sm_f(I,[(-30,-126),(0,-130),(30,-125)],5)
        if glasses: eyes(I,P,31,-86,21,glass=27,thick=0); I.stroke([(-6+t*16,-90),(6+t*16,-90)],8,a=1,b=1); [I.stroke([(s*60+t*14,-90),(s*76-t*14,-88)],7,a=1,b=1) for s in(-1,1)]
        else: eyes(I,P,28,-86,10,thick=0)
        for i,s in enumerate((-1,1)): y=-124-P['bh']*10; I.part('brow').fill([(s*8+t*14,y+4),(s*30+t*14,y-10-P['brow'][i]*6),(s*56+t*10,y+2),(s*34+t*14,y+8)],PAPER,5.5)
        I.part('nose').fill([(t*26-9,-76),(t*26+9,-76),(t*30+20,-54),(t*26,-44),(t*26-20,-54)],SKIN,7)
        I.stroke([(t*20-16,-18+jd*.4),(t*20,-15+jd*.4),(t*20+16,-18+jd*.4)],6,a=.4,b=.4,peak=.5) if MOUTH[P['mouth']][1]*P['jaw']<.12 else I.dot(t*20,-16+jd*.6,17*MOUTH[P['mouth']][0],INK,4+11*MOUTH[P['mouth']][1]*P['jaw'])
        m=-P['jaw']*3; I.part('tash').fill([(t*24,-46+m),(t*24+26,-48+m),(t*20+58,-34+m),(t*20+66,-18+m),(t*20+44,-20+m),(t*22+18,-26+m),(t*22,-30+m),(t*22-18,-26+m),(t*20-44,-20+m),(t*20-66,-18+m),(t*20-58,-34+m),(t*24-26,-48+m)],PAPER,7); [sm_f(I,[(t*22+s*12,-42+m),(t*20+s*34,-34+m),(t*20+s*52,-24+m)],4) for s in(-1,1)]
        # the turban
        I.part('emma').fill([(-70,-118),(-82,-150),(-58,-188),(0,-204),(58,-188),(82,-150),(70,-118),(0,-138)],PAPER,9)
        for q,w in(([(-72,-134),(-20,-150),(70,-172)],8),([(-74,-160),(-10,-176),(44,-196)],7),([(-40,-134),(20,-146),(76,-146)],7),([(-50,-186),(0,-192),(24,-202)],5)): I.stroke(q,w,a=.15,b=.2,peak=.5)
def tea(I,fill=.75,spoon=None,steam=None):
    """glass with a saucer; origin = where the fingers hold it"""
    I.part('tea').fill([(-19,-34,'c'),(19,-34,'c'),(15,22,'c'),(-15,22,'c')],(214,222,226),5); y=-30+50*(1-fill); I.fill([(-17,y,'c'),(17,y,'c'),(14,19,'c'),(-14,19,'c')],TEA); I.stroke([(-10,-24),(-8,12)],4,PAPER,a=.5,b=.5)
    if spoon is not None: a=spoon; I.stroke([(6*math.cos(a),10),(14+8*math.cos(a),-62)],5,INK,a=.8,b=.8)
    if steam is not None:
        for k in(0,1): I.stroke([(-6+12*k+5*math.sin(steam*3+k+j*1.3),-44-j*22) for j in range(5)],5,PAPER,a=0,b=0,peak=.5,al=.75)
def ragab(I,P):
    """in his plastic chair; origin on the ground between his slippers; the seat is at 250"""
    g=P.get('glass_y',0.); I.part('galabeya')
    for s in(-1,1): I.fill([(s*34,-26),(s*72,-30),(s*92,-10),(s*88,2),(s*30,2)],INK,3); I.stroke([(s*44,-16),(s*64,-22),(s*84,-8)],7,PAPER,a=.4,b=.4)
    I.part('body').fill([(-44,-566),(-118,-540),(-142,-440),(-138,-330),(-156,-290),(-164,-236),(-150,-200),(-134,-120),(-122,-34),(0,-22),(122,-34),(134,-120),(150,-200),(164,-236),(156,-290),(138,-330),(142,-440),(118,-540),(44,-566)],PAPER,9)
    for x in(-104,-78,-52,-26,26,52,78,104):                                                       # stripes that bend over the knees
        I.stroke([(x*.86,-548+abs(x)*.15),(x*1.04,-440),(x*1.02,-330),(x*1.26,-270),(x*1.20,-226)],6,a=.7,b=.3); I.stroke([(x*1.02,-196),(x*.98,-120),(x*.94,-40)],6,a=.4,b=.7)
    [I.stroke([(q*152,-222),(q*112,-238),(q*62,-236),(q*22,-216)],9,a=.25,b=.05,peak=.45) for q in(-1,1)]                  # two knees under one cloth: a short curve each, nothing down the middle
    I.stroke([(-128,-300),(-60,-288),(20,-292)],7,a=.1,b=.1,peak=.5); I.stroke([(70,-196),(62,-130),(72,-52)],8,a=.1,b=.3,peak=.5); I.stroke([(-84,-194),(-90,-120),(-80,-60)],7,a=.1,b=.3,peak=.5)
    I.fill([(-22,-572,'c'),(0,-470,'c'),(22,-572,'c')],PAPER,7)
    kind=P.get('rh','pinch'); s2=lambda a,b,c,k,an=None,**q:(I.part('ra').lines([([a,((a[0]+b[0])/2,(a[1]+b[1])/2),b],58),([b,((b[0]+c[0])/2,(b[1]+c[1])/2),c],46)],PAPER,9),I.stroke([(b[0]-14,b[1]-8),(b[0]+4,b[1]-22),(b[0]+20,b[1]-14)],8,a=.1,b=.1),hand(I,k,c,math.degrees(math.atan2(c[1]-b[1],c[0]-b[0])) if an is None else an,1.05,**q))
    s2((-108,-506),P.get('Le',(-164,-380)),P.get('Lh',(-92,-276)),P.get('lh','flat'),*([P['La']] if P.get('La') is not None else []))
    if P.get('La') is not None: I.dot(-108,-506,37,PAPER); I.part('sh').stroke([(-118,-540),(-134,-536),(-146,-548)],8,a=.6,b=.2)
    with I.push(0,-582): ragab_head(I,P,P.get('glasses',True))
    if P.get('tea',True):
        c=P.get('Rh',(70,-430+g)); s2((108,-506),(170,-384),c,'pinch')
        with I.push(c[0]-38,c[1]-18): tea(I,P.get('fill',.75),P.get('spoon'),P.get('steam'))
        I.part('thumb').lines([([(c[0]-18,c[1]-22),(c[0]-34,c[1]-20),(c[0]-52,c[1]-16)],13)],PAPER,6)
    else: s2((108,-506),(164,-380),P.get('Rh',(92,-276)),P.get('rh2','flat'))
# ------------------------------------------------------------------ the family in the car
def aunt(I,P):
    """black abaya, red-flowered scarf, a handbag that has seen things; origin on the ground"""
    I.part('abaya').fill([(-70,-600),(-140,-540),(-176,-360),(-196,-120),(-190,-8),(190,-8),(196,-120),(176,-360),(140,-540),(70,-600)],INK,3)
    for p,w in(([(-90,-500),(-120,-320),(-130,-60)],9),([(-20,-420),(-34,-240),(-30,-40)],8),([(70,-470),(86,-280),(84,-50)],9),([(124,-470),(150,-300),(156,-90)],7)): I.stroke(p,w,PAPER,a=.05,b=.5,peak=.6)
    [I.fill([(s*20,-14),(s*70,-20),(s*92,-4),(s*84,6),(s*18,6)],PAPER,7) for s in(-1,1)]
    I.part('bag').stroke([(-150,-330),(-196,-420),(-116,-480)],12,RED,a=1,b=1); I.fill([(-240,-330),(-120,-336),(-104,-190),(-256,-186)],RED,9); I.fill([(-196,-300),(-166,-300),(-166,-276),(-196,-276)],PAPER,6)
    I.lines([([(-116,-470),(-168,-390),(-176,-338)],44)],INK,3); hand(I,'fist',(-176,-352),96,1.05)
    if P.get('wave') is not None: w=P['wave']; I.lines([([(116,-480),(196,-470),(232,-580)],44)],INK,3); hand(I,'open',(232,-576),-88+w*18,1.15)
    else: I.lines([([(116,-470),(170,-380),(110,-300)],44)],INK,3); hand(I,'relax',(116,-306),150,1.05)
    with I.push(0,-596,P['hr']):
        t=P['turn']; I.part('hij').fill([(-84,-60),(-88,-130),(-50,-186),(0,-196),(50,-186),(88,-130),(84,-60),(96,10),(60,54),(0,66),(-60,54),(-96,10)],RED,9)
        for x,y in((-66,-140),(-30,-176),(20,-180),(62,-146),(-76,-80),(78,-86),(-72,-10),(74,-16),(-40,34),(6,46),(46,30)): [I.dot(x+7*math.cos(a),y+7*math.sin(a),5,PAPER) for a in np.linspace(0,6.28,5,endpoint=False)]
        I.part('face').fill([(-54,-112),(0,-142),(54,-112),(58,-60),(38,-14),(0,-2),(-38,-14),(-58,-60)],SKIN,8); eyes(I,P,24,-80,15,lash=True,thick=8); I.part('nose').stroke([(t*22-4,-72),(t*28+7,-52),(t*24-8,-48)],6.5,a=.3,b=.6,peak=.6); mouth(I,P,t*18,-26,21); [I.dot(s*40+t*8,-48,8,(150,150,226),6) for s in(-1,1)]
def kid(I,P,girl=False,cap=True):
    """about 560 tall"""
    col=PAPER if girl else INK; I.part('kid')
    if girl: I.fill([(-46,-330),(-70,-240),(-112,-120),(112,-120),(70,-240),(46,-330)],RED,8); [I.dot(x,y,8,PAPER) for x,y in((-50,-170),(0,-150),(48,-176),(-20,-230),(26,-240),(0,-290))]; L=[([(s*36,-120),(s*36,-70),(s*36,-24)],24) for s in(-1,1)]; I.lines(L,PAPER,7)
    else: [I.fill([(s*8,-180),(s*70,-180),(s*62,-24),(s*20,-24)],(120,92,52),8) for s in(-1,1)]; I.fill([(-44,-332),(-78,-300),(-72,-164),(72,-164),(78,-300),(44,-332)],PAPER,8); [I.stroke([(-70,-290+i*34),(0,-284+i*34),(70,-290+i*34)],13,INK,a=1,b=1) for i in range(4)]
    [I.fill([(s*14,-26),(s*52,-28),(s*66,-6),(s*60,4),(s*12,4)],RED if not girl else INK,7) for s in(-1,1)]
    up=P.get('up',0.); a=(74,-296); b=(a[0]+46+20*up,a[1]+60-86*up); c=(b[0]+(-10+14*up),b[1]+56-150*up); I.lines([([a,((a[0]+b[0])/2,(a[1]+b[1])/2),b],26),([b,((b[0]+c[0])/2,(b[1]+c[1])/2),c],23)],PAPER if girl else SKIN,7); hand(I,P.get('uh','open') if up>.3 else 'relax',c,math.degrees(math.atan2(c[1]-b[1],c[0]-b[0])),.8)
    if not P.get('free'): I.lines([([(-74,-296),(-104,-236),(-88,-176)],26)],SKIN,7); hand(I,'relax',(-90,-184),76,.78)
    with I.push(0,-322,P['hr']):
        t=P['turn']; I.part('kh')
        if girl: [I.fill([(s*92,-150),(s*124,-120),(s*120,-60),(s*92,-40),(s*78,-90)],INK,3) for s in(-1,1)]; [I.dot(s*88,-140,11,RED) for s in(-1,1)]
        [I.fill([(s*66-t*14,-92),(s*84-t*14,-98),(s*84-t*14,-70),(s*66-t*14,-62)],SKIN,6) for s in(-1,1)]
        I.fill([(-74,-116),(-44,-172),(0,-182),(44,-172),(74,-116),(66,-54),(34,-10),(0,-2),(-34,-10),(-66,-54)],SKIN,8.5); eyes(I,P,29,-84,19,lash=girl,thick=8); I.part('n').stroke([(t*22-6,-58),(t*24+2,-54),(t*22+8,-60)],5.5,a=.4,b=.4,peak=.5); mouth(I,P,t*18,-32,19)
        if girl: I.fill([(-78,-112),(-60,-172),(0,-196),(60,-172),(78,-112),(40,-150),(4,-132),(-36,-150)],INK,2)
        elif cap: I.fill([(-78,-116),(-66,-176),(0,-204),(66,-176),(78,-116),(0,-132)],RED,8); I.fill([(-20+t*50,-134),(60+t*50,-134),(112+t*46,-116),(60+t*50,-106),(-20+t*50,-116)],RED,8); I.dot(0,-202,7,INK)
# ------------------------------------------------------------------ the street: one face per person, five fingers each
def passer(I,k,P):
    """bust, origin at the chin. k picks who it is"""
    t=P['turn']; I.part('p%d'%k); dark=k in(1,4,6); body={0:(120,92,52),1:INK,2:PAPER,3:RED,4:INK,5:(150,146,140),6:INK,7:RED}[k]
    I.fill([(-38,16),(-130,46),(-164,120),(-160,320,'c'),(160,320,'c'),(164,120),(130,46),(38,16)],body,9)
    if k==2: [I.stroke([(x,60+abs(x)*.2),(x*1.05,310)],6,a=.8,b=.8) for x in(-110,-70,-30,30,70,110)]
    if k==4: I.fill([(-34,20,'c'),(0,150,'c'),(34,20,'c')],PAPER,5); I.fill([(-10,44),(10,44),(16,130),(0,150),(-16,130)],RED,5)                     # suit and tie
    if k==5: I.fill([(-60,30),(60,30),(80,320,'c'),(-80,320,'c')],PAPER,7)                                                                       # apron
    with I.push(0,0,P['hr']):
        w,h={0:(66,150),1:(60,160),2:(70,138),3:(62,146),4:(58,166),5:(78,140),6:(60,146),7:(60,150)}[k]; I.fill([(-28,-24),(28,-24),(34,34),(-34,34)],SKIN,8); jd=P['jaw']*8
        if k not in(3,6): [I.fill([(s*w*.95-t*14,-h*.62),(s*w*1.25-t*14,-h*.68),(s*w*1.25-t*14,-h*.46),(s*w-t*14,-h*.38)],SKIN,7) for s in(-1,1)]
        if k==7: I.fill([(-84,-60),(-96,-130),(-50,-190),(30,-196),(90,-150),(96,-40),(110,60),(60,40),(-60,40),(-104,50)],INK,2)
        if k in(3,6):                                                          # headscarf: one whole shape, then the face set into it
            C_={3:PAPER,6:RED}[k]; I.part('scarf').fill([(-92,46),(-88,-30),(-86,-h*.74),(-52,-h*1.16),(0,-h*1.27),(52,-h*1.16),(86,-h*.74),(88,-30),(92,46),(48,78),(0,86),(-48,78)],C_,9); I.part('face').fill([(-w*.90,-h*.62),(-w*.62,-h*.90),(0,-h*.98),(w*.62,-h*.90),(w*.90,-h*.62),(w*.84,-h*.34),(w*.52,-14+jd),(0,-2+jd),(-w*.52,-14+jd),(-w*.84,-h*.34)],SKIN,7)
        else: I.fill([(-w,-h*.72),(-w*.7,-h*.96),(0,-h*1.04),(w*.7,-h*.96),(w,-h*.72),(w*.96,-h*.40),(w*.66,-12+jd),(0,3+jd),(-w*.66,-12+jd),(-w*.96,-h*.40)],SKIN,9)
        eyes(I,P,w*.44,-h*.60,w*.26,glass=w*.36 if k==4 else 0,lash=k in(3,6,7),thick=0 if k in(4,) else (15 if k in(0,5) else 9)); I.part('n').stroke([(t*24-5,-h*.56),(t*30+9,-h*.38),(t*26-10,-h*.34)],8,a=.3,b=.6,peak=.6)
        if k in(0,2,5): y=-h*.27; I.fill([(t*22,y-6),(t*20+w*.36,y-6),(t*20+w*.62,y+12),(t*22,y+6),(t*20-w*.62,y+12),(t*20-w*.36,y-6)],INK)
        mouth(I,P,t*20,-h*.16+jd*.5,w*.42)
        if k==0: I.fill([(-72,-h*.80),(-60,-h*1.12),(0,-h*1.24),(60,-h*1.12),(72,-h*.80),(0,-h*.90)],(120,92,52),8); I.fill([(-50,-h*.86),(50,-h*.86),(76,-h*.74),(0,-h*.70),(-76,-h*.74)],(120,92,52),8)          # driver's cap
        if k==1: [I.dot(x,-h*.98-abs(x)*-.18,17,INK) for x in range(-54,55,14)]; I.stroke([(-76,-h*.72),(-60,-h*1.14),(0,-h*1.26),(60,-h*1.14),(76,-h*.72)],22,INK,a=1,b=1); I.stroke([(-76,-h*.72),(-60,-h*1.14),(0,-h*1.26),(60,-h*1.14),(76,-h*.72)],10,PAPER,a=1,b=1); I.fill([(-68,-h*.70),(-86,-h*.74),(-88,-h*.42),(-66,-h*.36)],PAPER,7); I.fill([(68,-h*.70),(86,-h*.74),(88,-h*.42),(66,-h*.36)],PAPER,7)  # headphones
        if k==2: I.fill([(-72,-h*.84),(-70,-h*1.16),(-20,-h*1.30),(40,-h*1.26),(74,-h*1.10),(72,-h*.84),(0,-h*.98)],PAPER,8); [I.stroke(q,6,a=.2,b=.2,peak=.5) for q in([(-66,-h*.94),(0,-h*1.10),(66,-h*1.14)],[(-60,-h*1.12),(0,-h*1.22),(40,-h*1.24)])]
        if k in(3,6): I.part('fold').stroke([(-60,-6),(-20,22),(30,24),(72,-2)],7,PAPER if k==6 else INK,a=.2,b=.1); I.stroke([(-54,30),(0,50),(66,26)],6,PAPER if k==6 else INK,a=.2,b=.1)
        if k==4: I.fill([(-60,-h*.74),(-58,-h*.98),(-20,-h*1.08),(40,-h*1.06),(62,-h*.9),(60,-h*.74),(30,-h*.92),(-30,-h*.94)],INK)
        if k==5: I.fill([(-66,-h*.88),(-84,-h*1.24),(-40,-h*1.46),(0,-h*1.38),(44,-h*1.48),(86,-h*1.24),(66,-h*.88),(0,-h*.98)],PAPER,8); I.stroke([(-64,-h*.98),(0,-h*1.06),(64,-h*.98)],7,a=.6,b=.6,peak=.5)                                    # cook
        if k==7: I.fill([(-60,-h*.70),(-50,-h*1.02),(0,-h*1.12),(54,-h*1.0),(60,-h*.72),(20,-h*.96)],INK); I.fill([(40,-h*1.16),(62,-h*1.24),(60,-h*1.02),(80,-h*1.10),(58,-h*.96)],RED,5)
    u=P.get('up',1.); sd=1 if P.get('side',1)>0 else -1; x=130*sd; fc=PAPER if body in(INK,) else INK; ph=math.radians(98-180*u); el=(x*(1.32-.12*u),224-88*u); w_=(el[0]+sd*146*math.cos(ph),el[1]+146*math.sin(ph))
    I.part('hand'); I.stroke([(-x*.80,132),(-x*.72,214),(-x*.78,318)],8,fc,a=.1,b=.8,peak=.5); I.lines([([(x*.90,108),((x*.94+el[0])/2,(116+el[1])/2),el,((el[0]+w_[0])/2,(el[1]+w_[1])/2),w_],50)],body,8); I.dot(x*.86,106,30,body); I.stroke([(x*.66,136),(x*.76,190),(x*.98,214-30*u)],8,fc,a=.1,b=.4,peak=.6)
    g=math.degrees(math.atan2(math.sin(ph),sd*math.cos(ph))); hand(I,'5' if u>.35 else 'relax',w_,g+P.get('wag',0)*12*min(1,max(0,u)),1.45,sd)
# ------------------------------------------------------------------ the cat and the fly
def cat_sit(I,P):
    """black, straight as he is; origin on the ground; about 250 tall. turn -1..1"""
    t=P['turn']; tl=P.get('tail',0.); I.part('cat').stroke([(40,-14),(96,-10),(126,-34-20*tl),(118,-70-26*tl)],20,a=.8,b=.5); I.fill([(-46,-4),(-58,-60),(-40,-130),(-22,-166),(22,-166),(40,-130),(60,-60),(50,-4)],INK,2)
    [I.fill([(s*6,-4),(s*8,-90),(s*24,-92),(s*30,-4)],INK,3,PAPER) for s in(-1,1)] if False else [I.stroke([(s*4,-6),(s*7,-60),(s*3,-104)],4,PAPER,a=.4,b=.1) for s in(-1,1)]; I.stroke([(-34,-20),(-30,-60),(-36,-90)],4,PAPER,a=.1,b=.1); I.fill([(-14,-120),(0,-152),(14,-120),(0,-98)],PAPER)
    with I.push(0,-176,P['hr']): cat_head(I,P)
def cat_head(I,P):
    t=P['turn']; I.part('ch'); [I.fill([(s*14,-54),(s*46-t*6,-88,'c'),(s*50,-34)],INK,2) for s in(-1,1)]; [I.fill([(s*24,-54),(s*42-t*6,-76,'c'),(s*42,-44)],(140,130,206)) for s in(-1,1)]; I.fill([(-50,-26),(-36,-58),(0,-64),(36,-58),(50,-26),(34,2),(0,10),(-34,2)],INK,2)
    for i,s in enumerate((-1,1)):
        op=P['eo'][i]; x=s*20+t*10; w=14*(1-.25*abs(t)*(s*t>0))
        if op<.12: I.stroke([(x-w,-26),(x,-22),(x+w,-26)],4.5,PAPER,a=.4,b=.4,peak=.5)
        else: I.fill([(x-w,-26,'c'),(x,-26-13*op),(x+w,-26,'c'),(x,-26+11*op)],PAPER); I.dot(x+P['px']*6,-26+P['py']*4,3.6,INK,10*op)
    I.fill([(t*12-6,-10),(t*12+6,-10),(t*12,-3)],(140,130,206)); [I.stroke([(t*10+s*14,-4),(t*8+s*46,-9+j*8)],2.6,PAPER,a=1,b=.1,peak=.1) for s in(-1,1) for j in(0,1)]
def cat_walk(I,ph,P):
    """side view, going right; ph in steps"""
    I.part('cw'); b=5*math.sin(ph*2); 
    def lg(x,p,far): s=math.sin(p); c=max(0,math.cos(p)); I.stroke([(x,-92+b),(x+s*18+(6 if x>0 else -8),-48),(x+s*36,-6-c*18)],21,INK,a=1,b=.8); I.dot(x+s*36+5,-7-c*18,11,INK,8)
    lg(-62,ph,1); lg(58,ph+math.pi*1.5,1); I.fill([(-88,-104+b),(-60,-132+b),(0,-126+b),(60,-134+b),(92,-112+b),(80,-74+b),(20,-72+b),(-60,-70+b),(-90,-80+b)],INK,2); lg(-54,ph+math.pi,0); lg(66,ph+math.pi*.5,0)
    I.stroke([(-84,-108+b),(-122,-140+b),(-124,-196+8*math.sin(ph)),(-100,-226+10*math.sin(ph))],19,a=.9,b=.5); I.stroke([(-50,-116+b),(0,-112+b),(50,-118+b)],4,PAPER,a=.1,b=.1)
    with I.push(104,-126+b*1.3,0,.95): cat_head(I,dict(P,turn=P.get('turn',.6)))
def cat_held(I,P,sw=0.,st=1.):
    """hanging from one hand, longer than anyone expected; origin at the armpits; st = how far it has stretched"""
    with I.push(0,0,sw*8,1.+.22*(1-st),max(.2,st)):
        I.part('hc').stroke([(-22,196),(-30+sw*20,250),(-16+sw*40,286)],18,a=.9,b=.5); I.fill([(-40,-8),(-44,70),(-50,150),(-34,204),(0,212),(34,204),(50,150),(44,70),(40,-8)],INK,2); I.fill([(-16,20),(0,-8),(16,20),(18,120),(0,170),(-18,120)],PAPER); [I.stroke([(s*30,196),(s*36,226),(s*32+sw*8,250)],22,a=1,b=.8) for s in(-1,1)]
    with I.push(0,0,sw*8):
        [I.stroke([(s*38,6),(s*66,-4),(s*84,18)],19,a=1,b=.8) for s in(-1,1)]
        with I.push(0,-14): cat_head(I,P)
def fly(I,t,rest=False):
    I.part('fly'); f=0 if rest else math.sin(t*90)
    for s in(-1,1): I.fill([(0,-4),(s*14,-16-8*f),(s*22,-6-10*f),(s*10,2)],(222,222,226),2.4)
    I.dot(0,0,7,INK,9); I.dot(0,-9,5.5,INK); [I.stroke([(s*4,4+k*3),(s*11,8+k*4)],2,a=1,b=.6) for s in(-1,1) for k in(0,1)]
# ------------------------------------------------------------------ props
def phone_in(I): 
    with I.push(20,-8,0): I.fill([(-14,-54,'c'),(16,-54,'c'),(16,46,'c'),(-14,46,'c')],INK,2); I.fill([(-9,-46,'c'),(11,-46,'c'),(11,38,'c'),(-9,38,'c')],(60,52,48)); I.dot(-2,-38,4,PAPER)
def pan(I,t,eggs=3):
    """frying pan seen from a little above; origin at its middle"""
    I.part('pan').stroke([(150,-10),(260,-40),(330,-58)],34,INK,a=1,b=.8); I.stroke([(180,-18),(260,-42),(316,-56)],6,PAPER,a=.2,b=.2); I.dot(0,8,176,INK,70); I.dot(0,-2,168,PAPER,62); I.dot(0,-1,160,(58,50,46),57); r=np.random.default_rng(5)
    for k,(x,y) in enumerate(((-72,-4),(18,-20),(66,14))[:eggs]):
        w=2*math.sin(t*11+k*2); I.part('egg%d'%k).fill([(x+(46+7*math.sin(a*3+k)+w)*math.cos(a),y+(18+3*math.sin(a*2+k))*math.sin(a)) for a in np.linspace(0,6.28,12,endpoint=False)],PAPER,3); I.fill([(x-17,y-2),(x,y-15),(x+17,y-2),(x,y+5)],(40,150,240),3); I.stroke([(x-8,y-6),(x,y-10)],3.5,PAPER,a=.3,b=.3)
    for k in range(9):
        q=(t*2.6+k*.37)%1; x=-120+k*30+10*math.sin(k*7); y=-10-q*78+60*q*q; I.dot(x+q*18*math.cos(k*2.4),y,4.5*(1-q)+1.2,PAPER,al=1-q*.6)
def number(I,s,x,y,h,col=PAPER,w=1.):
    """٠-٩ in brush, for the count"""
    A={'٠':[[(0,-.42),(.10,-.5),(0,-.58),(-.10,-.5),(0,-.42)]],'١':[[(-.10,-.98),(.02,-.6),(.04,0)]],'٢':[[(-.20,-1.),(-.14,-.55),(-.12,0)],[(-.20,-.98),(-.02,-.70),(.20,-.98)]],'٣':[[(-.28,-1.),(-.20,-.55),(-.18,0)],[(-.27,-.96),(-.12,-.74),(.0,-.94),(.12,-.74),(.28,-1.)]],'٤':[[(.20,-.98),(-.12,-.80),(.10,-.54),(-.14,-.30),(.22,-.02)]],
       '٥':[[(0,-.86),(.26,-.44),(0,-.10),(-.26,-.44),(0,-.86)]],'٦':[[(-.22,-.96),(.10,-.90),(.12,-.45),(.16,0)]],'٧':[[(-.26,-.98),(-.02,-.02),(.24,-1.)]],'٨':[[(-.26,-.02),(0,-.98),(.26,-.02)]],'٩':[[(.12,-.62),(-.16,-.62),(-.12,-.94),(.10,-.92),(.12,-.5),(.20,0)]],':':[[(0,-.62),(0.01,-.60)],[(0,-.24),(.01,-.22)]]}
    n=len(s); adv=h*.62; x0=x-adv*(n-1)/2; I.part('num')
    for i,c in enumerate(s):
        for j,q in enumerate(A[c]): P=[(x0+adv*i+a*h*.86,y+b*h) for a,b in q]; dot=c in':'; I.stroke(P,h*(.17 if not dot else .15)*w,col,a=.7 if not dot else 1,b=.35 if not dot else 1,peak=.35,id_=ord(c)*10+j) if not dot else I.dot(P[0][0],P[0][1],h*.075*w,col)
if __name__=='__main__':
    S='/tmp/claude-0/s/984406924327/scratchpad/'; W=300; L=[]
    I=Ink(W*7,1240); f=lambda **k:dict(F0,**k)
    def at(c,r,fn,sc=.5,dy=0):
        with I.push(W*c+150,(580 if r==0 else 1200)+dy,sx=sc): fn()
    at(0,0,lambda:(hamada_bust(I,f()),hamada_head(I,f(smile=.6,mouth='E',jaw=.7,turn=-.4))),.75,-250); at(1,0,lambda:hamada_sit(I,f(eo=(.6,.6)))); at(2,0,lambda:ragab(I,f(spoon=.5,steam=1.,turn=-.3)),.7); at(3,0,lambda:aunt(I,f(wave=.4,smile=.5,mouth='A',jaw=.7)),.62); at(4,0,lambda:kid(I,f(up=1.,mouth='K',jaw=.5)),.62); at(5,0,lambda:kid(I,f(smile=.5),girl=True),.62)
    at(6,0,lambda:(cat_sit(I,f()),),.8); at(6,0,lambda:cat_walk(I,1.,f(px=.3)),.8,-300)
    for k in range(4): at(k,1,lambda:passer(I,k,f(mouth='A',jaw=.8,smile=.4,turn=.3*(-1)**k)),.62,-200)
    for k in range(4,8): at(k-4,1,lambda:passer(I,k,f(mouth='E',jaw=.8,smile=.6)),.4,-20) if False else None
    at(4,1,lambda:cat_held(I,f(eo=(1.,1.))),.8,-300); at(5,1,lambda:pan(I,1.2),.62,-420); at(6,1,lambda:(number(I,'٣٠٠',0,-240,200),number(I,'٢٩٨',0,0,200)),.7,-60)
    cv2.imwrite(S+'cast.jpg',over(np.full((1240,W*7,3),(150,170,178),np.uint8),I.a))
    I=Ink(W*4,560)
    for k in range(4,8):
        with I.push(W*(k-4)+150,340,sx=.68): passer(I,k,f(mouth='E',jaw=.8,smile=.6))
    cv2.imwrite(S+'cast2.jpg',over(np.full((560,W*4,3),(150,170,178),np.uint8),I.a))
