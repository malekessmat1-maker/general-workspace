"""our own position-based cloth: a sheet falls over a height map, settles, and can be pulled off by one edge.
cloth.py NAME HEIGHT width length nx ny settle_frames pull_frames"""
import sys,numpy as np,cv2
nm,hn,w,l,nx,ny,ns,npul=sys.argv[1],sys.argv[2],*[float(v) for v in sys.argv[3:5]],*[int(v) for v in sys.argv[5:9]]
Z=np.load(f'/home/user/nine/sim/h_{hn}.npz'); h=cv2.GaussianBlur(cv2.morphologyEx(Z['h'],cv2.MORPH_CLOSE,np.ones((9,9))),(0,0),1.3); x0,y0,d=float(Z['x0']),float(Z['y0']),float(Z['d']); gy,gx=np.gradient(h,d)
def samp(a,x,y): return cv2.remap(a.astype(np.float32),((x-x0)/d).astype(np.float32)[None],((y-y0)/d).astype(np.float32)[None],1,borderMode=cv2.BORDER_CONSTANT,borderValue=0)[0]
rng=np.random.default_rng(3); u,v=np.meshgrid(np.linspace(-w/2,w/2,nx),np.linspace(-l/2,l/2,ny)); P=np.stack([u.ravel(),v.ravel(),np.full(nx*ny,h.max()+.10)],1).astype(np.float32); P[:,2]+=.03*np.sin(P[:,0]*5+1)*np.cos(P[:,1]*4)+rng.normal(0,.004,nx*ny); V=np.zeros_like(P); I=np.arange(nx*ny).reshape(ny,nx)
C=[]
def add(A,B,k):
    r=np.linalg.norm(P0[A]-P0[B],axis=1)
    C.append((A,B,r[:,None].astype(np.float32),k))
P0=np.stack([u.ravel(),v.ravel(),0*u.ravel()],1)
for s,k in((1,1.),(2,.12)):
    for ph in range(2*s):
        if ph<s or True:
            J=[j for j in range(nx-s) if (j//s)%2==ph//s and j%s==ph%s]; add(I[:,J].ravel(),I[:,[j+s for j in J]].ravel(),k)
            J=[j for j in range(ny-s) if (j//s)%2==ph//s and j%s==ph%s]; add(I[J].ravel(),I[[j+s for j in J]].ravel(),k)
for a in(0,1): J=np.arange(a,ny-1,2); add(I[J][:,:-1].ravel(),I[J+1][:,1:].ravel(),.35); add(I[J][:,1:].ravel(),I[J+1][:,:-1].ravel(),.35)
edge=I[-1]; out=[]; SUB=6; dt=1/30/SUB
def path(t):
    """the hand: up a little, then away behind the car"""
    s=min(1,t/.35); s=s*s*(3-2*s); return np.array([0,.25*s+max(0,t-.15)**1.5*3.1,.75*s+.25*min(t,1.2)])
hold=None
for f in range(ns+npul):
    for q in range(SUB):
        V[:,2]-=9.8*dt; V*=.972 if f<ns else .993; Q=P+V*dt
        if f>=ns:
            if hold is None: hold=P[edge].copy(); gather=np.clip(hold[:,0]*.55,-9,9)
            t=(f-ns+q/SUB)/30; s=min(1,t/.4); T=hold+path(t); T[:,0]=hold[:,0]*(1-s)+gather*s
        for it in range(9 if f<ns else 14):
            for A,B,r,k in C:
                D=Q[A]-Q[B]; L=np.sqrt((D*D).sum(1,keepdims=True))+1e-9; g=D*((L-r)/L*.5*k); Q[A]-=g; Q[B]+=g
            if f>=ns: Q[edge]=T
        e=.014; z=np.maximum(samp(h,Q[:,0],Q[:,1]),0)+e; hit=Q[:,2]<z
        if hit.any():
            a=samp(gx,Q[:,0],Q[:,1]); b=samp(gy,Q[:,0],Q[:,1]); n=np.stack([-a,-b,np.ones_like(a)],1); ln=np.linalg.norm(n,axis=1); pen=(z-Q[:,2])/ln; n/=ln[:,None]; Q[hit]+=n[hit]*np.minimum(pen[hit],.05)[:,None]
            mu=.55 if f<ns else .10; flo=hit&(z<e+.02); mv=Q-P; vn=(mv*n).sum(1,keepdims=True)*n; vt=mv-vn; Q[hit]-=vt[hit]*np.where(flo[hit],.6,mu)[:,None]*.5
        V=(Q-P)/dt; sp=np.linalg.norm(V,axis=1,keepdims=True); V*=np.minimum(1,(3.5 if f<ns else 9)/np.maximum(sp,1e-6)); P=Q.astype(np.float32); V=V.astype(np.float32)
    if f>=ns-1: out.append(P.copy())
    if f%30==0: print(nm,f,'max speed %.2f'%sp.max(),flush=True)
np.savez(f'/home/user/nine/sim/{nm}.npz',P=np.stack(out).astype(np.float32),nx=nx,ny=ny)
