"""the real Land Cruiser's own outline, turned into a height map for the cover to fall on (nose towards -y, 4.95 m long)"""
import cv2,numpy as np
a=cv2.imread('/home/user/nine/cars/lc.png',-1)[...,3]>128; ys,xs=np.where(a); L=4.95; k=L/(xs.max()-xs.min()); g=ys.max(); d=.025; X,Y=1.4,2.9
top=np.array([ (g-np.where(a[:,x])[0].min())*k if a[:,x].any() else 0 for x in range(a.shape[1])]); top=cv2.medianBlur(top.astype(np.float32)[None],5)[0]
gx=np.arange(-X,X+d/2,d); gy=np.arange(-Y,Y+d/2,d); px=xs.max()-(gy+L/2)/k; pr=np.where((px>xs.min())&(px<xs.max()),np.interp(px,np.arange(len(top)),top),0)
w=.96-.16*np.clip((pr-1.15)/.6,0,1); h=np.where(np.abs(gx)[None]<w[:,None],pr[:,None]*(1-.05*(np.abs(gx)[None]/w[:,None])**4),0); h=np.where((np.abs(gx)[None]>=w[:,None])&(np.abs(gx)[None]<.97),np.minimum(pr,1.12)[:,None],h)
np.savez('/home/user/nine/sim/h_lc.npz',h=h.astype(np.float32),x0=-X,y0=-Y,d=d); print(h.shape,h.max(),k)
