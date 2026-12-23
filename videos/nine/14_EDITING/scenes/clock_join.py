"""lay the re-rendered chair area over the counting shot, soft at the edges; keeps the first frames in clock_old/"""
import cv2, numpy as np, os, glob
R='/home/user/nine/raw/pilot/'; X0,X1,Y0,Y1=736,1584,544,896; F=24
os.makedirs(R+'clock_old',exist_ok=True); h,w=Y1-Y0,X1-X0
rx=np.minimum(np.arange(w)+1,np.arange(w)[::-1]+1)/F; ry=np.minimum(np.arange(h)+1,np.arange(h)[::-1]+1)/F
a=np.minimum(np.clip(rx,0,1)[None],np.clip(ry,0,1)[:,None])[...,None]; a=a*a*(3-2*a); E=[]
for i in range(181):
    n=f'clock_{i:04d}.jpg'; o=R+'clock_old/'+n
    if not os.path.exists(o): os.replace(R+n,o)
    b=cv2.imread(o).astype(np.float32); c=cv2.imread(R+f'clockc_{i:04d}.jpg').astype(np.float32); assert c.shape==(h,w,3),(n,c.shape)
    q=b[Y0:Y1,X0:X1]; m=(a<1)[...,0]; E.append(np.abs(q-c)[m].mean()); b[Y0:Y1,X0:X1]=q*(1-a)+c*a; cv2.imwrite(R+n,np.clip(b+.5,0,255).astype(np.uint8),[1,97])
print('edge difference mean %.2f max %.2f at frame %d'%(np.mean(E),np.max(E),int(np.argmax(E))))
