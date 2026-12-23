"""real cars: cut a photographed car out of its brand photo (ISNet mask + guided edge). cutout.py sk-131 ..."""
import sys,cv2,numpy as np,onnxruntime as ort
G='/home/user/supakoto/gallery/'; O='/home/user/nine/cars/'
so=ort.SessionOptions(); so.intra_op_num_threads=2; S=ort.InferenceSession('/home/user/nine/models/isnet.onnx',so,providers=['CPUExecutionProvider']); nm=S.get_inputs()[0].name
def guided(I,p,r=6,e=2e-4):
    b=lambda a:cv2.blur(a,(2*r+1,)*2); mi,mp=b(I),b(p); a=(b(I*p)-mi*mp)/(b(I*I)-mi*mi+e); c=mp-a*mi; return b(a)*I+b(c)
for n in sys.argv[1:]:
    x=cv2.imread(G+n+'.webp'); h,w=x.shape[:2]; r=cv2.resize(x,(1024,1024))[...,::-1].astype(np.float32)/255-.5
    m=S.run(None,{nm:r.transpose(2,0,1)[None]})[0][0,0]; m=(m-m.min())/(m.max()-m.min()); m=cv2.resize(m,(w,h),interpolation=cv2.INTER_CUBIC)
    c,l,st,_=cv2.connectedComponentsWithStats((m>.5).astype(np.uint8)); k=1+st[1:,4].argmax(); keep=cv2.dilate((l==k).astype(np.uint8),np.ones((9,9))); m=np.clip(m,0,1)*keep
    m=np.clip((guided(cv2.cvtColor(x,6).astype(np.float32)/255,m.astype(np.float32))-.12)/.76,0,1); cv2.imwrite(O+n+'.png',np.dstack([x,(m*255).astype(np.uint8)])); print(n,x.shape,st[k])
