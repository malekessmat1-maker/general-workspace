"""the thumbnail, 1280x720 and full size.  pilot_thumb.py OUTDIR"""
import sys; O=sys.argv[1]; sys.argv=['x','none']
import pilot as P; from pilot import *
bg=push(plate('close'),1.10,960,540); bg=cv2.GaussianBlur(bg,(0,0),5); az=-59
bg=(bg.astype(np.float32)*np.array([.94,1.0,1.06],np.float32)*(1-.38*np.clip(np.hypot((np.arange(W)-900)/1300,(np.arange(H)[:,None]-520)/900),0,1)**2)[...,None]).clip(0,255).astype(np.uint8)
S=S_(yaw=-10.,ht=-4.,hr=-6.,hy=6.,px=.35,py=.1,eo=(1.25,1.25),es=1.22,bh=1.,mouth='K',jaw=.25,R=(-215,872,120),hr_='5',rp=(-.8,-1,0),L=(120,480,70),hl='fist')
x,y,s=560,2590,2.22; I=Ink(W,H,0,.7)
with I.push(x,y,0,s): draw(I,S)
im=over(bg,light(rim(I.a,7),az,px=40))
cv2.fillPoly(im,[np.array(((205,848),(243,858),(262,874),(236,872),(205,860)),np.int32)],tuple(int(v) for v in im[900,215]),cv2.LINE_AA); cv2.polylines(im,[np.array(((164,844),(205,850),(243,852),(266,853),(300,842)),np.int32)],False,tuple(int(v) for v in INK),13,cv2.LINE_AA)      # the raised shoulder: one clean line, seen this large
# the words
def big(im,t,cx,cy,sz,col,ol,rot=-3,font=RUQ,pad=18):
    a=np.pad(eng.txt(t,font,sz),60); hh,ww=a.shape; a=cv2.warpAffine(a,cv2.getRotationMatrix2D((ww/2,hh/2),-rot,1.),(ww,hh)); o=cv2.GaussianBlur(cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*pad+1,)*2)),(0,0),1.2)
    x0,y0=int(cx-ww/2),int(cy-hh/2); X0,Y0,X1,Y1=max(0,x0),max(0,y0),min(W,x0+ww),min(H,y0+hh); a,o=(q[Y0-y0:Y1-y0,X0-x0:X1-x0,None].astype(np.float32) for q in(a,o)); r=im[Y0:Y1,X0:X1].astype(np.float32); o=np.clip(o,0,1); r=r*(1-o)+np.array(ol,np.float32)*o; im=im.copy(); im[Y0:Y1,X0:X1]=np.clip(r*(1-a)+np.array(col,np.float32)*a,0,255).astype(np.uint8); return im
im=big(im,'قال لي',1640,185,165,PAPER,INK)
im=big(im,'خمس دقايق',1440,420,275,PAPER,INK)
J=Ink(W,H,0,.9); J.stroke([(1075,782),(1380,756),(1860,730)],240,RED,a=.93,b=.9,peak=.5); im=over(im,J.a)
im=big(im,'من 3 ساعات',1462,750,200,PAPER,RED,pad=2)
cv2.imwrite(O+'/pilot_thumb_full.png',im); cv2.imwrite(O+'/pilot_thumb.jpg',cv2.resize(im,(1280,720),interpolation=cv2.INTER_AREA),[1,93])
