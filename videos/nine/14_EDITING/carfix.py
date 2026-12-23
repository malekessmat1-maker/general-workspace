"""tidy the cut-outs by hand: background scraps, and the wheel hidden by the photo's own logo is replaced by the same car's other wheel"""
import cv2,numpy as np
D='/home/user/nine/cars/'
def fix(n,out,cuts,src,dst,r,k,ylim):
    a=cv2.imread(D+n+'.png',-1).astype(np.float32); h,w=a.shape[:2]
    for p in cuts:
        m=cv2.GaussianBlur(cv2.fillPoly(np.zeros((h,w),np.float32),[np.array(p,np.int32)],1,cv2.LINE_AA),(0,0),.8); a[...,3]*=1-m
    M=np.float32([[1/k,0,src[0]-dst[0]/k],[0,1/k,src[1]-dst[1]/k]]); b=cv2.warpAffine(a,M,(w,h),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP)
    yy,xx=np.mgrid[:h,:w]; d=np.hypot(xx-dst[0],yy-dst[1])/k; disc=np.clip((r-d)/2.5,0,1); far=(np.abs(xx-dst[0])<330)&(yy>ylim)
    a[...,3]=np.where(far,a[...,3]*np.clip((ylim+6-yy)/6,0,1),a[...,3]); m=disc[...,None]*np.clip((yy-dst[1]+r*.95)/(r*.5),0,1)[...,None]
    c=a.copy(); c[...,:3]=a[...,:3]*(1-m)+b[...,:3]*m; c[...,3]=np.maximum(a[...,3],disc*255); 
    low=(d<r)&(d>r*.80); c[...,:3]=np.where(low[...,None],np.minimum(c[...,:3],30+0*c[...,:3]),c[...,:3]); cv2.imwrite(D+out+'.png',np.clip(c,0,255).astype(np.uint8))
fix('sk-131','corolla',[[(1506,690),(1600,690),(1600,760),(1549,760),(1519,737)]],(1325,865),(337,877),104,1.07,922)
fix('sk-108','lc',[[(0,0),(760,0),(760,336),(460,341),(300,344),(270,358),(190,360),(168,372),(158,400),(148,425),(0,425)],[(1512,600),(1600,600),(1600,664),(1523,664)]],(1328,832),(390,823),117,1.02,926)
a=cv2.imread(D+'sk-083.png',-1); m=np.zeros(a.shape[:2],np.uint8); cv2.fillPoly(m,[np.array([(1080,250),(1600,250),(1600,560),(1510,552),(1400,520),(1290,505),(1110,500)],np.int32)],1); a[...,3]=np.where(m==1,0,a[...,3]); cv2.imwrite(D+'cupra.png',a)
