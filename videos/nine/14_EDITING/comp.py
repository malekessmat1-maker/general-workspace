"""puts drawn people into the rendered street: their light, their shadow, their place"""
import sys, os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','07_ANIMATION_RIGS'))
import numpy as np, cv2, math
from ink import *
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
    s=cv2.GaussianBlur(s,(0,0),1.2*soft).astype(np.float32)/255; far=np.clip((np.abs(np.arange(H)-fy))/220,0,1)[:,None]; s=s*(1-far*.35)+cv2.GaussianBlur(s,(0,0),6*soft)*(far*.35)
    if clip is not None: s=s*clip
    if contact:
        x0,x1=xs.min()*4,xs.max()*4; c=np.zeros((H,W),np.float32); cv2.ellipse(c,(int((x0+x1)/2),int(fy)),(max(4,int((x1-x0)*.42)),max(3,int((x1-x0)*.05))),0,0,360,1,-1,cv2.LINE_AA); s=np.maximum(s,cv2.GaussianBlur(c,(0,0),max(2,(x1-x0)*.03))*.8)
    r=bg.astype(np.float32); r*=1-(1-np.array(col,np.float32))*(s*al/.52*.92)[...,None]; return np.clip(r,0,255).astype(np.uint8) if bg.dtype==np.uint8 else r
def light(a,az,warm=(.86,.95,1.03),shade=(.99,.96,.92),k=.20,px=26):
    """the drawing keeps its ink, but its paper takes the sun on one side and the sky on the other"""
    m=a[...,3].astype(np.float32)/255; sx=1 if az>0 else -1; b=cv2.GaussianBlur(m,(0,0),px/2); g=np.clip((b-np.roll(b,-sx*px,1))*1.6+(b-np.roll(b,px//2,0))*.0,-1,1)      # + on the side away from the sun
    lit=np.clip(.5-g,0,1)[...,None]; c=np.array(warm,np.float32)*lit+np.array(shade,np.float32)*(1-lit)*(1-k); o=a.astype(np.float32); o[...,:3]*=c; return np.clip(o,0,255).astype(np.uint8)
