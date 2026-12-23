"""puts drawn people into the rendered street: their light, their shadow, their place"""
import sys, os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','07_ANIMATION_RIGS'))
import numpy as np, cv2, math
from ink import *
def box(m,pad,step=4):
    """the part of the frame a layer really covers, with room for its blur"""
    H,W=m.shape[:2]; q=np.maximum.reduceat(np.maximum.reduceat(m,np.arange(0,H,step),0),np.arange(0,W,step),1); ys,xs=np.where(q>0)
    return None if not len(ys) else (max(0,ys.min()*step-pad),min(H,(ys.max()+1)*step+pad),max(0,xs.min()*step-pad),min(W,(xs.max()+1)*step+pad))
def shadow(bg,a,foot,az,el,k=.13,al=.52,col=(.42,.40,.44),soft=1.,contact=True,clip=None,wall=None):
    """cast shadow: every point of the figure slides along the ground away from the sun. az: + sun from the right of the camera, 0 = behind the camera; k = how flat the ground looks from here
    wall=(pixels of ground behind the feet before a wall starts): there the shadow climbs"""
    H,W=bg.shape[:2]; h,w=a.shape[:2]; m=a[...,3]; ys,xs=np.where(m[::4,::4]>40)
    if not len(ys): return bg
    L=1/math.tan(math.radians(max(6,el))); dx,dz=-math.sin(math.radians(az))*L,math.cos(math.radians(az))*L; fx,fy=foot      # per pixel of height
    M=np.array([[1,-dx,dx*fy],[0,dz*k,fy-dz*k*fy]],np.float32); s=cv2.warpAffine(m,M,(W,H),flags=cv2.INTER_LINEAR)
    if wall:
        c=wall/max(1e-3,dz*k); y0=fy-c                                                       # the part of him higher than c lands on the wall: from there it stands up again
        if dz>0:
            M2=np.array([[1,0,-dx*c],[0,1,c-wall]],np.float32); s2=cv2.warpAffine(m,M2,(W,H)); yy=np.arange(H)[:,None]; s=np.where(yy<fy-wall,s2,s)
    e=0
    if contact: x0,x1=xs.min()*4,xs.max()*4; e=max(4,int((x1-x0)*.42))+int(max(2,(x1-x0)*.03)*4)+4
    b=box(s,int(22*soft)+8); cx=int((xs.min()*4+xs.max()*4)/2)
    if contact: ey=max(3,int((x1-x0)*.05))+int(max(2,(x1-x0)*.03)*4)+4; q=(max(0,int(fy)-ey),min(H,int(fy)+ey),max(0,cx-e),min(W,cx+e)); b=q if b is None else (min(b[0],q[0]),max(b[1],q[1]),min(b[2],q[2]),max(b[3],q[3]))
    if b is None or b[1]<=b[0] or b[3]<=b[2]: return bg.copy()
    Y,X=slice(b[0],b[1]),slice(b[2],b[3]); s=s[Y,X]                                            # from here on only the piece of street the shadow touches
    s=cv2.GaussianBlur(s,(0,0),1.2*soft).astype(np.float32)/255; far=np.clip((np.abs(np.arange(b[0],b[1])-fy))/220,0,1)[:,None].astype(np.float32); s=s*(1-far*.35)+cv2.GaussianBlur(s,(0,0),6*soft)*(far*.35)
    if clip is not None: s=s*clip[Y,X]
    if contact:
        c=np.zeros(s.shape,np.float32); cv2.ellipse(c,(cx-b[2],int(fy)-b[0]),(max(4,int((x1-x0)*.42)),max(3,int((x1-x0)*.05))),0,0,360,1,-1,cv2.LINE_AA); s=np.maximum(s,cv2.GaussianBlur(c,(0,0),max(2,(x1-x0)*.03))*.8)
    o=bg.copy(); r=o[Y,X].astype(np.float32); r*=1-(1-np.array(col,np.float32))*(s*al/.52*.92).astype(np.float32)[...,None]; o[Y,X]=np.clip(r,0,255) if bg.dtype==np.uint8 else r; return o
def light(a,az,warm=(.86,.95,1.03),shade=(.99,.96,.92),k=.20,px=26):
    """the drawing keeps its ink, but its paper takes the sun on one side and the sky on the other"""
    bx=box(a[...,3],int(px*2.6)+8)
    if bx is None: return a
    Y,X=slice(bx[0],bx[1]),slice(bx[2],bx[3]); A=a[Y,X]; m=A[...,3].astype(np.float32)/255; sx=1 if az>0 else -1; b=cv2.GaussianBlur(m,(0,0),px/2); g=np.clip((b-np.roll(b,-sx*px,1))*1.6,-1,1)      # + on the side away from the sun
    lit=np.clip(.5-g,0,1)[...,None]; w=np.array(warm,np.float32); d=np.array(shade,np.float32)*(1-k); o=A.astype(np.float32); o[...,:3]*=d+(w-d)*lit; R=a.copy(); R[Y,X]=np.clip(o,0,255); return R
