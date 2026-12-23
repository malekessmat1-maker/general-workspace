"""TAKAI 1 'Hidden': the remote in its bag, the salon under sheets, the cabinet nobody may touch... and the car. We cover what we love until we forget to look at it."""
from eng import *
DUR=37.4; E0=32.4
C={n:Clip('covered','pullx' if n=='pull' and V else n) for n in('remote','salon0','nish','cover','pull','salon1')}; HERO=RAW+('hero/hero_0000.jpg' if V else 'covered_h/hero_0000.jpg')
S=[(0,'remote',0,1.),(3.6,'salon0',0,1.),(9.9,'nish',0,1.),(13.7,'cover',0,1.),(17.3,'remote',2.2,.6),(18.7,'nish',1.6,.8),(20.1,'salon0',2.4,.8),(21.7,'cover',3.4,.6),(23.3,'pull',0,1.),(26.45,'salon1',.4,1.),(28.3,'hero',0,1.)]
vo=Voice('covered',[(.8,.03,2.14),(4.1,3.47,5.58),(7.0,5.63,8.02),(10.7,8.94,10.93),(14.4,11.63,14.03),(17.35,14.04,17.90),(21.75,17.88,21.25),(28.75,21.25,23.66)])
CAP=[(-.3,2.9,'الريموت… في كيس','The remote. In a bag.'),(4.1,6.2,'الصالون… تحت ملاية','The salon. Under a sheet.'),(7.0,9.4,'مستنّي ضيوف من ألفين وتلتاشر','Expecting guests since 2013.'),(10.7,12.7,'النيش… للفرجة بس','The cabinet. For looking at only.'),(14.4,16.8,'والعربية… تحت غطا','And the car. Under a cover.'),(17.35,19.3,'إحنا بنغطّي أغلى حاجة عندنا','We cover the things we love most'),(19.45,21.25,'عشان نحافظ عليها','to keep them safe'),(21.75,22.75,'وننسى…','and we forget'),(22.9,25.1,'إننا جبناها عشان نشوفها','we bought them to look at them'),(28.75,29.95,'الحماية الصح…','The right protection'),(30.05,31.4,'مابتتشافش','is the kind you can’t see')]
def ground(x,yl,s,k):
    """the shadow under the car fades out towards the camera instead of stopping at a line (yl: the row where the car meets the floor)"""
    yl-=5*s; y=np.arange(x.shape[0],dtype=np.float32)[:,None,None]; q=np.clip((y-yl)/(95*s),0,1); return x*(1-.40*k*(1-q*q*(3-2*q))*(y>=yl-.5))
def pull(t):                                              # same camera as scenes/lc3d.py ppull
    if not V: b=sm((t-1.)/1.9); return ground(C['pull'](t),H*.745,(72-14*b)/46.5,sm((t-2.3)/.5))
    b=sm((t-1.55)/1.45); return ground(C['pull'](t),H*(.5+.16-.028*b+(66-17.5*b)/36*1.35/12.7),(66-17.5*b)/46.5,sm((t-2.3)/.5))
_h={}
def hero(t):
    if 'h' not in _h:
        a=cv2.imread(HERO); _h['h']=(a[...,::-1].astype(np.float32)/255) if a is not None else C['pull'].img(93)[...,::-1].astype(np.float32)/255
        hh,ww=_h['h'].shape[:2]; _h['h']=ground(_h['h'],hh*(.615+46.5/36*1.35/12.7) if V else hh*.745,hh/1920 if V else hh/864,1.) if a is not None else _h['h']; yy,xx=np.mgrid[0:hh,0:ww].astype(np.float32); _h['g']=(xx+yy*.55)/ww; L=_h['h'].mean(2); s=_h['h'].max(2)-_h['h'].min(2); y=yy/hh; _h['m']=cv2.GaussianBlur((np.clip((L-.42)*5,0,1)*(s<.22)*((y>(.545 if V else .32))&(y<(.735 if V else .69)))).astype(np.float32),(0,0),4)[...,None]
    a=_h['h']; hh,ww=a.shape[:2]; u=sm(t/4.3); z=lerp(1.05,1.0,u)*W/ww; g=lerp(-.2,2.0,sm((t-1.6)/2.1)); x=a+_h['m']*np.exp(-((_h['g']-g)/.075)**2)[...,None]*np.array([.34,.31,.25],np.float32)      # one light walks along a film that is not there to see
    M=np.float32([[z,0,W/2-z*ww*(.5+.02*(1-u))],[0,z,H/2-z*hh*.5]]); return cv2.warpAffine(x,M,(W,H),flags=cv2.INTER_AREA if z<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
G={'remote':(1.12,1.0,1.03),'salon0':(1.02,1.0,1.0),'nish':(1.14,1.0,1.02),'cover':(1.25,1.0,1.03),'pull':(1.12,1.0,1.02),'salon1':(1.06,1.02,1.03),'hero':(1.12,1.0,1.02)}
def shot(n,t):
    x=hero(t) if n=='hero' else pull(t) if n=='pull' else C[n](t); e,s,c=G[n]; g=x.mean(2,keepdims=True); x=(g+(x-g)*s*1.06)*e; x=(x-.36)*c*1.06+.36; return np.clip(x*np.array([1.025,1.,.965],np.float32),0,1.2)
YY=np.mgrid[0:H,0:W][0].astype(np.float32)[...,None]/H
def draw(t):
    if t>=E0: return takai_end(t-E0,'شوفها كل يوم','See it every day')
    i=max(j for j,s in enumerate(S) if t>=s[0]); s=S[i]; tt=(t-s[0])*s[3]+s[2]; x=shot(s[1],tt); d=t-s[0]
    if s[1]=='salon1': x=x*(.35+.65*sm((d-.12)/.10)) if d<.3 else x                                # somebody finds the switch
    k=max(win(t,a,b+.25,.14,.2) for a,b,*_ in CAP); x=x*(1-(.46 if V else .66)*k*np.exp(-((YY-(.845 if V else .885))/(.075 if V else .085))**2)) if not os.environ.get('CLEAN') else x
    x=spoken(x,t,CAP,cy=H*(.83 if V else .868),size=74,sh=.7); return x*(1-sm((t-E0+.45)/.45))
def sound(m):
    vo.lay(m,1.0); m.add(0,'1787',.0+.03,dur=23.,a=.5,b=1.,hi=6000); m.add(0,sub(50,48,2.),.10)
    m.add(.12,'2389',.20,dur=1.2); m.add(2.9,'2389',.10,dur=.7,rate=1.15); m.add(3.6,'1061',.10); 
    for i,t in enumerate(np.arange(3.9,9.8,1.)): m.add(t,'1061',.13 if i%2 else .10,dur=.2,pan=.35)          # the salon clock, the only guest
    m.add(9.95,'2183',.12,rate=1.4); m.add(11.0,'2183',.07,rate=1.7,pan=-.3); m.add(13.7,sub(70,40,1.2),.30); m.add(17.3,'2389',.12,dur=.8); m.add(18.7,'2183',.10,rate=1.4); m.add(20.1,'1061',.12,dur=.2)
    m.add(23.55,'1898',.55,dur=1.6); m.add(23.7,noise(1.7,250,3600,4)*np.hanning(int(1.7*SR))[:,None],.30,pan=-.1); m.add(24.0,'2607',.22,rate=.75,dur=1.7); m.add(25.7,sub(82,40,1.2),.55); m.add(26.55,'2585',.42); m.add(26.7,'871',.07,lo=1500); m.add(29.9,'871',.05,lo=1800); m.add(E0,sub(62,40,1.5),.3)
    m.music('n520047',0,.52,((0,.0),(1.2,.35),(13.6,.45),(17.3,.55),(21.6,.4),(22.8,.12),(23.6,.12),(24.6,.95),(28.5,1.),(32.,.95),(37,.6)))
    for t,a,b in vo.s: m.dip(t,t+b-a,.5)
if __name__=='__main__': mk('covered',draw,DUR,sound,-16,dict(vig=.20,hal=.10,grain=.011))
