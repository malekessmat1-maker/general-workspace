"""his model sheets: turnaround, expressions, mouths, hands, poses.  sheets.py OUTDIR [page ...]"""
import sys; from sami import *
S='/tmp/claude-0/s/984406924327/scratchpad/'
SEIZA=dict(legs='seiza',dy=-352,hl='flat',hr_='flat',L=(74,452,150),R=(-74,452,150))
def cells(L,w,h,sc,ox,oy,bg=(150,170,178),cols=6):
    rows=-(-len(L)//cols); I=Ink(w*cols,h*rows)
    for i,(n,k) in enumerate(L):
        J=Ink(w,h); 
        with J.push(ox,oy,sx=sc): draw(J,dict(P0,**k))
        I.a[h*(i//cols):h*(i//cols+1),w*(i%cols):w*(i%cols+1)]=J.a
    return over(np.full((h*rows,w*cols,3),bg,np.uint8),I.a)
C=dict(yaw=22,hl='grip')
EX=[('calm',{}),('wide',dict(eo=(1.15,1.15),es=1.12,bh=1.,mouth='K',jaw=.2)),('suspicious',dict(eo=(.28,.62),brow=(.5,-.3),px=.7,hr=4)),('shut',dict(eo=(0,0))),('sad',dict(eo=(.6,.6),brow=(-.8,-.8),py=.6,ht=8,ms=-1)),('anger',dict(eo=(.5,.5),brow=(.9,.9),mouth='S',jaw=.6)),
    ('A',dict(mouth='A',jaw=1.)),('E',dict(mouth='E',jaw=.8)),('O',dict(mouth='O',jaw=.8)),('pleased',dict(smile=1.,ht=2)),('low hat',dict(ht=24)),('look',dict(px=-.9,yaw=22,hy=-8))]
# ---- the final sheets: paper, one title, a label under every drawing
from PIL import Image,ImageDraw,ImageFont
import glob
FT=next(iter(glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)),None)
def page(name,title,L,w,h,sc,ox,oy,cols,out):
    rows=-(-len(L)//cols); im=np.full((h*rows+120+44*rows,w*cols+80,3),(222,233,240),np.uint8); lab=[]
    for i,(n,k) in enumerate(L):
        J=Ink(w,h)
        with J.push(ox,oy,sx=sc): k(J) if callable(k) else draw(J,dict(P0,**k))
        x,y=40+w*(i%cols),100+(h+44)*(i//cols); im[y:y+h,x:x+w]=over(im[y:y+h,x:x+w].copy(),J.a); lab.append((x+w/2,y+h+18,n))
    P_=Image.fromarray(im[...,::-1]); d=ImageDraw.Draw(P_); f=lambda z:ImageFont.truetype(FT,z) if FT else ImageFont.load_default(z)
    d.text((44,30),title,font=f(34),fill=(20,20,24)); [d.text((x,y),n,font=f(20),fill=(120,24,34),anchor='mm') for x,y,n in lab]; P_.save(f'{out}/{name}.png')
def walkp(ph,yaw=62.):
    f=lambda p:(175*math.sin(p),max(0,math.cos(p))*62); z1,h1=f(ph); z2,h2=f(ph+math.pi); b=abs(math.sin(ph)); sw=math.sin(ph)
    return dict(yaw=yaw,fl=(60,h1,z1),fr=(-60,h2,z2),dy=-26*b-6,L=(120,520-20*sw,60-95*sw),R=(-120,520+20*sw,60+95*sw),hl='fist',hr_='fist',bow=4,eo=(.6,.6),hr=2.5*sw)
B=dict(hl='grip'); FL=dict(hl='flat',hr_='flat')
PAGES=dict(
 turnaround=('SAMI / TURNAROUND',[('front',dict(yaw=0)),('3/4',dict(yaw=38)),('side',dict(yaw=88)),('3/4 back',dict(yaw=140)),('back',dict(yaw=180))],680,900,.80,290,860,5),
 expressions=('SAMI / EXPRESSIONS',[(n,dict(C,**k)) for n,k in EX if len(n)>1],440,430,1.02,220,1130,5),
 mouths=('SAMI / MOUTH SHAPES (scarf)',[(m,dict(C,yaw=12,mouth=m,jaw=j)) for m,j in (('X',0),('M',.2),('A',1.),('E',.8),('S',.5),('O',.8),('U',.6),('F',.5),('L',.7),('K',.6))],530,480,1.25,265,1325,5),
 hands=('SAMI / HANDS',[(k,(lambda k:lambda I:hand(I,k,(-40,0),0,1.))(k)) for k in ('fist','grip','1','2','3','4','5','open','flat','point','phone','relax','pinch')],300,300,1.7,150,150,7),
 poses=('SAMI / POSES',[('waiting (seiza)',dict(yaw=25,**SEIZA)),('seiza, side',dict(yaw=80,**SEIZA)),('hand on the sword',dict(yaw=0)),('ready',dict(yaw=40,ht=26,dy=-70,fl=(210,0,-40),fr=(-190,0,120))),('bow',dict(yaw=60,bow=48,L=(70,480,130),R=(-70,480,130),**FL)),('on the phone',dict(yaw=15,L=(128,806,46),la=-20,hl='phone',lp=(1,-.7,.1))),('five minutes',dict(yaw=0,R=(-205,770,120),hr_='5',rp=(-.8,-1,0))),('facing right',dict(yaw=-38))],620,760,.66,320,720,4),
 walk=('SAMI / WALK CYCLE, 8 DRAWINGS',[(str(i+1),walkp(i*math.pi/4)) for i in range(8)],480,720,.62,220,680,4))
if __name__=='__main__':
    O=sys.argv[1]; [page(n,PAGES[n][0],*PAGES[n][1:],O) for n in (sys.argv[2:] or PAGES)]
