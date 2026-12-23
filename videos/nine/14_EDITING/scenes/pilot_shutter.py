"""The stone at the foot of the wall was built a little too thick: it came through between the slats of the grey shutter, in every view.
This closes the gaps on the rendered pictures: what is stone-coloured inside the shutter becomes the dark groove seen higher up on the same shutter, in the same light.
The untouched renders are kept in raw/pilot/orig.   python3 pilot_shutter.py [name ...]"""
import cv2,numpy as np,glob,os,sys,shutil
R='/home/user/nine/raw/pilot/'; O=R+'orig/'; os.makedirs(O,exist_ok=True)
WIDE=((1078,1440,1440,1078),(568,568,752,752)); NOSE=((852,1152,1152,858),(440,438,640,700)); NEAR=((1426,1920,1920,1426),(340,340,980,980))
P={'seta_0000':NEAR,'chn_0000':NEAR,'seta_0001':((1888,1920,1920,1888),(275,275,1080,1080)),'seta_0002':((1586,1920,1920,1586),(676,676,1002,1002)),'seta_0003':((1016,1920,1920,1016),(366,366,840,840)),
   'seta_0004':((1220,1920,1920,1220),(316,316,950,950)),'seta_0005':((1034,1512,1512,1034),(0,0,64,64)),'seta_0006':((1276,1920,1920,1276),(446,446,884,884)),'seta_0007':WIDE,
   **{f'setb_000{i}':NOSE for i in (1,2,3)},**{f'chc_000{i}':NOSE for i in (0,1,2)},'test_wait_0000':WIDE}
UP={'seta_0005':'seta_0007'}                                                                # no clean slats in that view: the groove colour comes from another one
def fix(f):
    n=os.path.basename(f)[:-4]; q=P.get(n) or (WIDE if n.startswith(('clock_','home_','test_home')) else None)
    if q is None or 'clockc' in n or 'homem' in n: return
    if not os.path.exists(O+n+'.jpg'): shutil.copy2(f,O+n+'.jpg')
    im=cv2.imread(O+n+'.jpg').astype(np.float32); H,W=im.shape[:2]; x,y=(np.array(v,np.float32)*(W/1920) for v in q); m=np.zeros((H,W),np.float32); cv2.fillPoly(m,[np.stack([x,y],1).astype(np.int32)],1.); m=cv2.GaussianBlur(m,(0,0),.8)*m
    M={'seta_0007':'seta_0008','test_home_0063':'homem_0062'}.get(n) or ('homem_'+n[5:] if n.startswith('home_') else None)      # the car and its load stand in front
    if M: q2=cv2.imread(R+M+'.jpg',0); m*=1-np.clip(cv2.dilate(cv2.resize(q2,(W,H)),np.ones((5,5),np.uint8)).astype(np.float32)/255*1.5,0,1)
    lr=np.log((im[...,2]+4)/(im[...,0]+4)); lum=im.mean(2)
    x0,y0=int(x.min()),int(y.min()); h=int(150*W/1920); up=np.s_[max(0,y0-h):max(1,y0-8),x0+6:int(x.max())-2]; st=np.s_[y0+10:y0+int(110*W/1920),max(0,x0-int(150*W/1920)):x0-12]
    if n in UP or n.startswith(('chc','chn','home_','test_home')): ref=np.float32((62,56,50)) if n in UP else REF[own(n)][0]; a,c=(-.12,.42) if n in UP else REF[own(n)][1:]
    else:
        U=im[up].reshape(-1,3); L=U.mean(1); ref=U[(L<np.percentile(L,22))&(L>np.percentile(L,4))].mean(0); a=np.median(lr[up]); c=np.median(lr[st])
    REF[n]=(ref,a,c); e=.46 if n.startswith('clock_') else .30; w=np.clip((lr-(a+e*(c-a)))/(.30*(c-a)),0,1); w=w*w*(3-2*w)*m
    inside=w>.6; k=np.clip(lum/max(1.,np.median(lum[inside]) if inside.any() else 1.),.45,1.25)[...,None]; out=im*(1-w[...,None])+ref*k*w[...,None]
    cv2.imwrite(f,out.clip(0,255).astype(np.uint8),[1,97]); return a,c,float(w.sum()/max(1,m.sum()))
REF={}
own=lambda n:'seta_0000' if n=='chn_0000' else 'seta_0007' if 'home' in n else 'setb_0001'                    # whose measurements to use when the car or the chair hides the wall
if __name__=='__main__':
    F=sorted(glob.glob(R+'*.jpg'),key=lambda f:(os.path.basename(f).startswith(('ch','home_','test_home')),f)); A=sys.argv[1:]
    for f in F:
        n=os.path.basename(f)[:-4]
        if A and n not in A and n not in('seta_0000','setb_0001','seta_0007'): continue
        r=fix(f)
        if r and not n.startswith(('clock_','home_')): print(n,'shutter %.2f stone %.2f covered %.2f'%r)
