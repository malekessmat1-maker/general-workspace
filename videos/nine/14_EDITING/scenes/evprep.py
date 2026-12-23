"""flat artwork for the evidence shots: number tents, the L-shaped scale, and the marks themselves (alpha PNGs)"""
import sys; sys.argv=['x']; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING'); from eng import *; import cv2
D='/home/user/nine/ev/'; os.makedirs(D,exist_ok=True); s=lambda n,a: cv2.imwrite(D+n,a)
def digit(ch,c=(255,255,255)):
    im=np.zeros((900,760,3),np.uint8); im[:]=(38,26,196); t=np.asarray(txt(ch,ARB,560)); a=t[...,-1] if t.ndim==3 else t; a=a/a.max(); ys,xs=np.where(a>.05); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]; k=min(520/a.shape[0],460/a.shape[1]); a=cv2.resize(a.astype(np.float32),None,fx=k,fy=k); y,x=(900-a.shape[0])//2,(760-a.shape[1])//2
    im[y:y+a.shape[0],x:x+a.shape[1]]=(im[y:y+a.shape[0],x:x+a.shape[1]]*(1-a[...,None])+np.array(c)*a[...,None]).astype(np.uint8); cv2.rectangle(im,(26,26),(734,874),(255,255,255),10); return im
for i,c in enumerate('١٢٣٤',1): s(f'n{i}.png',digit(c))
# L scale, 12 x 12 cm at 100 px per cm
n=1300; L=np.zeros((n,n,4),np.uint8); L[:,:210]=(242,244,245,255); L[-210:,:]=(242,244,245,255)
for q in range(0,121):
    p=60+q*10; l=90 if q%10==0 else 62 if q%5==0 else 40
    if p<n-215: cv2.line(L,(210,n-p),(210-l,n-p),(20,20,20,255),4 if q%10==0 else 3)
    if p>215: cv2.line(L,(p,n-210),(p,n-210+l),(20,20,20,255),4 if q%10==0 else 3)
    if q%20==0 and q>0:
        if p<n-260: cv2.putText(L,str(q//10),(26,n-p+20),0,1.7,(20,20,20,255),6,cv2.LINE_AA)
        if p>260: cv2.putText(L,str(q//10),(p-24,n-28),0,1.7,(20,20,20,255),6,cv2.LINE_AA)
for k in range(2):
    c=(105,n-105) ; cv2.circle(L,c,58,(20,20,20,255),5,cv2.LINE_AA); cv2.ellipse(L,c,(58,58),0,0,90,(20,20,20,255),-1,cv2.LINE_AA); cv2.ellipse(L,c,(58,58),0,180,270,(20,20,20,255),-1,cv2.LINE_AA)
s('scale.png',L)
def nz(h,w,sg,seed): a=cv2.GaussianBlur(np.random.default_rng(seed).normal(0,1,(h,w)).astype(np.float32),(0,0),sg); return (a-a.min())/(a.max()-a.min())
def marks(name,seed,W,H,P,col,scuff=None,edge=None):
    r=np.random.default_rng(seed); a=np.zeros((H,W),np.float32); e=np.zeros_like(a)
    for (x0,y0,x1,y1,w,al,bow) in P:
        u=np.linspace(0,1,160); p=np.stack([x0+(x1-x0)*u,y0+(y1-y0)*u+bow*np.sin(u*np.pi)+np.cumsum(r.normal(0,.7,160))],1); k=.45+.55*np.convolve(r.random(160),np.ones(9)/9,'same')*2
        for i in range(159): t=np.zeros_like(a[:1,:1]); q=float(min(1,al*k[i]*min(1,i/12)*min(1,(159-i)/30))); cv2.line(a,tuple(np.round(p[i]*8).astype(int)),tuple(np.round(p[i+1]*8).astype(int)),q,max(1,int(w*(.5+.7*math.sin(math.pi*u[i])))),cv2.LINE_AA,3)
    a*=np.clip((nz(H,W,2.5,seed)-.33)*6,.15,1); a=cv2.GaussianBlur(a,(0,0),1.0); im=np.zeros((H,W,4),np.float32); im[...,:3]=np.array(col)[::-1]; im[...,3]=a
    if scuff:
        cx,cy,rx,ry,an,c2,al=scuff; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); ca,sa=math.cos(an),math.sin(an); d=((xx-cx)*ca+(yy-cy)*sa)/rx; f=(-(xx-cx)*sa+(yy-cy)*ca)/ry; m=np.exp(-(d*d+f*f)**1.5)*np.clip((nz(H,W,2.2,seed+1)*.45+nz(H,W,18,seed+2)*.75-.50)*3.6,0,1)*al; A=m+im[...,3]*(1-m); im[...,:3]=(np.array(c2)[::-1]*m[...,None]+im[...,:3]*(im[...,3]*(1-m))[...,None])/np.maximum(A,1e-4)[...,None]; im[...,3]=A
    s(name,np.clip(im*255,0,255).astype(np.uint8))
r=np.random.default_rng(5); P=[(150+r.uniform(-60,60),300+i*46+r.uniform(-14,14),1250+r.uniform(-260,120),410+i*40+r.uniform(-20,20),r.uniform(3,11),r.uniform(.5,1),r.uniform(-24,24)) for i in range(7)]
marks('m_case.png',3,1500,900,P,(.80,.82,.86),(700,470,520,170,.09,(.70,.71,.74),.55))
P=[(120,520,1330,390,16,1,-40),(160,560,1280,440,8,.8,-34),(300,590,1100,500,5,.7,-20),(620,350,1180,310,4,.6,-10)]
marks('m_bike.png',8,1500,900,P,(.13,.13,.14),(860,440,430,92,-.11,(.66,.05,.05),.85))
# ring left by a glass of tea: 8 cm across, 1000 px
n=1000; yy,xx=np.mgrid[0:n,0:n].astype(np.float32); d=np.hypot(xx-500,yy-500); th=np.arctan2(yy-500,xx-500); g=nz(n,n,30,2); R=312+5*np.sin(th*3+1); w=9+9*(.5+.5*np.sin(th*1+2.2)); a=np.exp(-((d-R)/w)**4)*(.35+.65*np.clip((.5+.5*np.sin(th+.6))*1.5,0,1))+np.exp(-((d-R-w)/3.)**2)*.55; a+=np.clip((R-d)/40,0,1)*.07
for x,y,q in((860,330,26),(905,420,12),(840,700,17),(150,790,14)): dd=np.hypot(xx-x,yy-y); a=np.maximum(a,np.clip((q-dd)/2,0,1)*.42+np.exp(-((dd-q)/2.6)**2)*.6)
a*=.75+.5*g; im=np.zeros((n,n,4),np.float32); im[...,:3]=(.035,.12,.34); im[...,3]=np.clip(a,0,.92); s('m_tea.png',(im*255).astype(np.uint8)); 
L=np.zeros((680,1080,4),np.float32); L[8:-8,8:-8]=(.90,.955,.965,1); g=nz(680,1080,40,9)[...,None]; L[...,:3]*=.93+.09*g
for tx_,sz,y,c in(('ماء زمزم',300,300,(.33,.30,.05)),('للحاجة · ٥ لتر',110,560,(.15,.14,.13))):
    t=np.asarray(txt(tx_,ARB if sz>200 else AR,sz)).astype(np.float32); t=t[...,-1] if t.ndim==3 else t; t/=t.max(); h,w=t.shape; k=min(1,980/w); t=cv2.resize(t,None,fx=k,fy=k); h,w=t.shape; y0,x0=max(0,y-h//2),(1080-w)//2; h=min(h,680-y0); t=t[:h]; L[y0:y0+h,x0:x0+w,:3]=L[y0:y0+h,x0:x0+w,:3]*(1-t[...,None])+np.array(c)*t[...,None]
s('zam.png',np.clip(L*255,0,255).astype(np.uint8)); print('ok')

def doily(out='/home/user/nine/ev/doily.png'):
    """a crochet doily, the one every cabinet has (used by covered3d.py). evprep.py doily"""
    import numpy as np,cv2,math
    n=1400; a=np.zeros((n,n),np.float32); c=n/2; L=lambda p,q,w=7: cv2.line(a,tuple(int(v*8) for v in p),tuple(int(v*8) for v in q),1.,w,cv2.LINE_AA,3); P=lambda r,t:(c+r*math.cos(t),c+r*math.sin(t))
    for r in(40,90,150,235,330,430,540): cv2.circle(a,(int(c),int(c)),r,1.,8 if r!=540 else 11,cv2.LINE_AA)
    for r0,r1,k,w in((0,40,8,7),(40,90,16,6),(90,150,32,6),(330,430,96,5)):
        for i in range(k): t=2*math.pi*i/k; L(P(r0,t),P(r1,t),w)
    for i in range(32):
        t=2*math.pi*i/32; d=math.pi/32
        for r0,r1 in((150,235),(430,540)): L(P(r0,t),P(r1,t+d),6); L(P(r0,t+2*d),P(r1,t+d),6)
    for i in range(16):
        t=2*math.pi*i/16
        for s in(-1,1):
            q=[P(235+95*u,t+s*.10*math.sin(math.pi*u)) for u in np.linspace(0,1,16)]
            for x,y in zip(q,q[1:]): L(x,y,7)
        L(P(235,t),P(330,t),5)
    for i in range(48):
        t=2*math.pi*i/48; x,y=P(576,t); cv2.circle(a,(int(x),int(y)),36,1.,8,cv2.LINE_AA); x,y=P(616,t); cv2.circle(a,(int(x),int(y)),9,1.,-1,cv2.LINE_AA)
    r=np.random.default_rng(1); m=cv2.GaussianBlur(r.normal(0,1,(n,n)).astype(np.float32),(0,0),14); m/=np.abs(m).max(); yy,xx=np.mgrid[0:n,0:n].astype(np.float32); m2=np.roll(m,300,0); a=cv2.remap(a,xx+m*9,yy+m2*9,cv2.INTER_LINEAR); im=np.zeros((n,n,4),np.uint8); im[...,:3]=(214,228,234); im[...,3]=np.clip(a*255,0,255); cv2.imwrite(out,im)
if __name__=='__main__' and 'doily' in __import__('sys').argv: doily()
