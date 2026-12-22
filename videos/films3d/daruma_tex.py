"""paint the daruma's skin: u = angle (front at the middle), v = height. Two versions: one eye, two eyes."""
import numpy as np, cv2, math
from PIL import Image, ImageDraw, ImageFont
W,H=4096,2048; F='/home/user/supakoto/r4/font/package/400Regular/YujiSyuku_400Regular.ttf'; O='/home/user/supakoto/r4/tex/daruma'
import os; os.makedirs(O,exist_ok=True); C=W//2; rng=np.random.default_rng(4)
def Y(z): return int(H*(1-z))
def brush(d,pts,w0,w1,col,n=160):
    P=np.array([pts[0],*pts,pts[-1]],float)
    for s in range(len(pts)-1):
        a,b,c,e=P[s:s+4]
        for u in np.linspace(0,1,n//(len(pts)-1)):
            q=.5*(2*b+(c-a)*u+(2*a-5*b+4*c-e)*u*u+(3*b-a-3*c+e)*u**3); g=(s+u)/(len(pts)-1); r=(w0+(w1-w0)*g)*(.72+.28*math.sin(math.pi*min(1,g*1.05)))+rng.normal(0,.35); d.ellipse([q[0]-r,q[1]-r,q[0]+r,q[1]+r],fill=col)
def skin(both,metal=False):
    red=(150,14,16); im=Image.new('RGB',(W,H),(0,0,0) if metal else red); d=ImageDraw.Draw(im); gold=(255,255,255) if metal else (226,164,58); cream=(0,0,0) if metal else (240,222,190); ink=(0,0,0) if metal else (14,11,11); white=(0,0,0) if metal else (248,244,236)
    # face
    fy=Y(.665); d.ellipse([C-560,fy-330,C+560,fy+330],fill=gold); d.ellipse([C-535,fy-306,C+535,fy+306],fill=cream)
    for s in(-1,1):
        X=lambda x:C+s*x
        ex,ey=X(235),fy-10; d.ellipse([ex-158,ey-128,ex+158,ey+128],fill=ink); d.ellipse([ex-143,ey-114,ex+143,ey+114],fill=white)
        if both or s==1: d.ellipse([ex-66,ey-62,ex+66,ey+62],fill=ink); d.ellipse([ex-34,ey-38,ex-10,ey-14],fill=white)
        brush(d,[(X(70),fy-120),(X(170),fy-215),(X(330),fy-205),(X(455),fy-95)],26,8,ink)                       # brows
        for k in range(5): brush(d,[(X(150+62*k),fy-196+6*k),(X(168+68*k),fy-238+10*k),(X(204+72*k),fy-252+20*k)],11,3,ink,50)
        brush(d,[(X(36),fy+128),(X(150),fy+118),(X(260),fy+170),(X(380),fy+146)],20,4,ink); brush(d,[(X(40),fy+146),(X(130),fy+176),(X(210),fy+232)],15,3,ink)   # moustache
        brush(d,[(X(470),fy-40),(X(498),fy+60),(X(440),fy+170)],14,4,ink)
        # gold swirls on the robe
        for k,(x0,z0,q) in enumerate([(760,.62,1.),(860,.36,1.2),(640,.22,.8)]):
            brush(d,[(X(x0),Y(z0)),(X(x0+130*q),Y(z0+.06*q)),(X(x0+230*q),Y(z0-.01)),(X(x0+170*q),Y(z0-.07*q)),(X(x0+95*q),Y(z0-.03*q)),(X(x0+140*q),Y(z0-.005))],15,6,gold)
        for z in(.10,.13): d.line([(X(0),Y(z)),(X(2048),Y(z))],fill=gold,width=9)
    brush(d,[(C-40,fy+66),(C,fy+84),(C+40,fy+66)],9,9,ink,60); brush(d,[(C-70,fy+206),(C,fy+196),(C+70,fy+206)],15,15,(0,0,0) if metal else (150,20,22),80)
    f=ImageFont.truetype(F,430); d.text((C,Y(.262)),'福',font=f,fill=gold,anchor='mm')
    a=cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2BGR)
    if not metal: g=cv2.GaussianBlur(rng.normal(0,1,(H//4,W//4)).astype(np.float32),(0,0),6); g=cv2.resize(g/g.std(),(W,H)); a=np.clip(a*(1+.05*g[...,None]),0,255).astype(np.uint8)
    return a
cv2.imwrite(O+'/one.png',skin(False)); cv2.imwrite(O+'/two.png',skin(True)); cv2.imwrite(O+'/gold.png',skin(True,True))
