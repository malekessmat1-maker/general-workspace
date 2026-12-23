"""his model sheets: turnaround, expressions, mouths, hands, poses.  sheets.py [test]"""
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
EX=[('calm',{}),('wide',dict(eo=(1.15,1.15),es=1.12,bh=1.,mouth='K',jaw=.2)),('suspicious',dict(eo=(.28,.62),brow=(.5,-.3),px=.7,hr=4)),('shut',dict(eo=(0,0))),('sad',dict(eo=(.6,.6),brow=(-.8,-.8),py=.6,ht=14,ms=-1)),('anger',dict(eo=(.5,.5),brow=(.9,.9),mouth='S',jaw=.6)),
    ('A',dict(mouth='A',jaw=1.)),('E',dict(mouth='E',jaw=.8)),('O',dict(mouth='O',jaw=.8)),('pleased',dict(smile=1.,ht=2)),('low hat',dict(ht=24)),('look',dict(px=-.9,yaw=22,hy=-8))]
if __name__=='__main__':
    cv2.imwrite(S+'t1.jpg',cells([('f',dict(yaw=0)),('q',dict(yaw=38,ht=20)),('s',dict(yaw=88)),('b',dict(yaw=180)),('z',dict(yaw=25,**SEIZA)),('z2',dict(yaw=80,**SEIZA)),('st',dict(yaw=40,ht=26,dy=-70,fl=(210,0,-40),fr=(-190,0,120))),('bow',dict(yaw=60,bow=48,L=(70,480,130),R=(-70,480,130),hl='flat',hr_='flat')),('b0',dict(yaw=0,bow=45,L=(70,480,130),R=(-70,480,130),hl='flat',hr_='flat')),('ph',dict(yaw=15,L=(128,806,46),la=-20,hl='phone',lp=(1,-.7,.1))),('five',dict(yaw=0,R=(-205,770,120),hr_='5',rp=(-.8,-1,0))),('m',dict(yaw=-38))],330,620,.54,165,585))
    cv2.imwrite(S+'t2.jpg',cells([(n,dict(C,**k)) for n,k in EX],330,330,1.15,165,1230))
