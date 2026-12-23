"""A small ink-and-paper vector engine: splines, tapered brush strokes and a transform stack, drawn into premultiplied RGBA.
Points are (x,y) or (x,y,'c') for a hard corner. Everything 'boils' a little: control points wander between three drawings."""
import numpy as np, cv2, math
INK=(26,22,20); PAPER=(228,233,236); RED=(44,26,190); WASH=(176,166,160); SHADE=(196,192,190)      # BGR
def _h(*a):
    x=0
    for v in a: x=(x*1000003^hash(v))&0xffffffff
    return x
def spline(P,closed=True,n=10):
    """centripetal Catmull-Rom through the points, sharp where marked"""
    Q=[(float(p[0]),float(p[1])) for p in P]; C=[len(p)>2 for p in P]; m=len(Q); Q=np.array(Q)
    if m<3: return Q
    segs=range(m if closed else m-1); out=[]
    for i in segs:
        a,b=i,(i+1)%m; p1,p2=Q[a],Q[b]
        p0=(2*p1-p2 if C[a] or (not closed and a==0) else Q[(a-1)%m]); p3=(2*p2-p1 if C[b] or (not closed and b==m-1) else Q[(b+1)%m])
        d=lambda u,v:max(1e-3,np.hypot(*(v-u))**.5); t0=0; t1=t0+d(p0,p1); t2=t1+d(p1,p2); t3=t2+d(p2,p3); k=max(2,min(26,int(np.hypot(*(p2-p1))/n)+2)); t=np.linspace(t1,t2,k,endpoint=False)[:,None]
        A1=(t1-t)/(t1-t0)*p0+(t-t0)/(t1-t0)*p1; A2=(t2-t)/(t2-t1)*p1+(t-t1)/(t2-t1)*p2; A3=(t3-t)/(t3-t2)*p2+(t-t2)/(t3-t2)*p3; B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2; B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3; out.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
    if not closed: out.append(Q[-1:])
    return np.concatenate(out)
class Ink:
    def __init__(s,w,h,boil=0,amp=1.): s.w,s.h=w,h; s.a=np.zeros((h,w,4),np.uint8); s.M=[np.eye(3)]; s.b=boil; s.amp=amp; s.k=0; s.lit=None
    # transforms
    def push(s,x=0,y=0,rot=0,sx=1,sy=None,px=0,py=0,skew=0):
        """move to x,y, rotate degrees and scale about the pivot px,py"""
        sy=sx if sy is None else sy; r=math.radians(rot); c,n=math.cos(r),math.sin(r); T=np.array([[c*sx,-n*sy+skew,x],[n*sx,c*sy,y],[0,0,1.]])@np.array([[1,0,-px],[0,1,-py],[0,0,1.]]); s.M.append(s.M[-1]@T); return s
    def pop(s): s.M.pop(); return s
    def __enter__(s): return s
    def __exit__(s,*a): s.pop()
    def at(s,p): q=s.M[-1]@np.array([p[0],p[1],1.]); return q[0],q[1]
    def sc(s): m=s.M[-1]; return math.sqrt(abs(m[0,0]*m[1,1]-m[0,1]*m[1,0]))
    def _jit(s,P,id_):
        if not s.amp: return P
        r=np.random.default_rng(_h(id_,s.b,len(P))); j=r.normal(0,s.amp/max(.05,s.sc()),(len(P),2)); return [(p[0]+q[0],p[1]+q[1])+tuple(p[2:]) for p,q in zip(P,j)]
    def poly(s,Q,col,al=1.):
        """a finished outline, in local units"""
        Q=np.c_[Q,np.ones(len(Q))]@s.M[-1].T; q=np.round(Q[:,:2]*16).astype(np.int32)
        if q[:,0].max()<0 or q[:,1].max()<0 or q[:,0].min()>s.w*16 or q[:,1].min()>s.h*16: return s
        if al>=.999: cv2.fillPoly(s.a,[q],(*[float(c) for c in col],255.),cv2.LINE_AA,4)
        else:
            m=np.zeros((s.h,s.w),np.uint8); cv2.fillPoly(m,[q],255,cv2.LINE_AA,4); y0,y1=max(0,q[:,1].min()//16-2),min(s.h,q[:,1].max()//16+3); x0,x1=max(0,q[:,0].min()//16-2),min(s.w,q[:,0].max()//16+3); k=(m[y0:y1,x0:x1].astype(np.float32)/255*al)[...,None]; r=s.a[y0:y1,x0:x1].astype(np.float32); s.a[y0:y1,x0:x1]=np.clip(r*(1-k)+np.array([*col,255.],np.float32)*k+.5,0,255).astype(np.uint8)
        return s
    def _id(s): s.k+=1; return s.k
    def fill(s,P,col=PAPER,line=0,lc=INK,closed=True,al=1.,id_=None,smooth=True):
        """a filled shape; line = brush outline width, thicker below and to the right, like a loaded brush"""
        id_=id_ or s._id(); Q=spline(s._jit(P,id_)) if smooth else np.array([p[:2] for p in s._jit(P,id_)],float)
        if line:
            t=np.roll(Q,-1,0)-np.roll(Q,1,0); n=np.c_[t[:,1],-t[:,0]]/np.maximum(1e-6,np.hypot(*t.T))[:,None]
            ar=np.sum(Q[:,0]*np.roll(Q[:,1],-1)-np.roll(Q[:,0],-1)*Q[:,1]); n=n if ar>0 else -n
            w=line*(.72+.42*(n@np.array([.45,.89])))*(1+.16*np.sin(np.arange(len(Q))*.21+id_)); s.poly(Q+n*w[:,None],lc,al)
        s.poly(Q,col,al); return s
    def stroke(s,P,w=8,col=INK,a=.0,b=.0,peak=.4,id_=None,al=1.):
        """a brush stroke through P: width w, thinning to a·w at the start and b·w at the end"""
        id_=id_ or s._id(); Q=spline(s._jit(P,id_),False); t=np.gradient(Q,axis=0); n=np.c_[-t[:,1],t[:,0]]/np.maximum(1e-6,np.hypot(*t.T))[:,None]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T))]; u=d/max(1e-6,d[-1])
        f=np.where(u<peak,a+(1-a)*np.sin(u/max(peak,1e-3)*math.pi/2),b+(1-b)*np.cos((u-peak)/max(1-peak,1e-3)*math.pi/2)); f=f*(1+.10*np.sin(u*17+id_)); W=(w/2*f)[:,None]; s.poly(np.r_[Q+n*W,(Q-n*W)[::-1]],col,al); return s
    def part(s,n): s.k=_h(*[ord(c) for c in n])%100000; return s
    def offs(s,Q,w,id_=0):
        t=np.roll(Q,-1,0)-np.roll(Q,1,0); n=np.c_[t[:,1],-t[:,0]]/np.maximum(1e-6,np.hypot(*t.T))[:,None]; ar=np.sum(Q[:,0]*np.roll(Q[:,1],-1)-np.roll(Q[:,0],-1)*Q[:,1]); n=n if ar>0 else -n
        return Q+n*(w*(.72+.42*(n@np.array([.45,.89])))*(1+.16*np.sin(np.arange(len(Q))*.21+id_)))[:,None]
    def union(s,L,col=PAPER,line=9,lc=INK):
        """several shapes that read as one: one outline round all of them"""
        R=[]
        for P in L: i=s._id(); R.append((spline(s._jit([tuple(q) for q in P],i)),i))
        for Q,i in R: s.poly(s.offs(Q,line,i),lc)
        for Q,i in R: s.poly(Q,col)
        return s
    def lines(s,L,col=PAPER,line=8,lc=INK):
        """thick limbs drawn as strokes [(points,width)], one outline round all: fingers"""
        k0=s.k
        for P,w in L: s.stroke(P,w+2*line,lc,a=.9,b=.86,peak=.5); s.dot(*P[-1][:2],(w/2+line)*.93,lc); s.dot(*P[0][:2],(w/2+line)*.93,lc)
        s.k=k0
        for P,w in L: s.stroke(P,w,col,a=.9,b=.86,peak=.5); s.dot(*P[-1][:2],w/2*.9,col); s.dot(*P[0][:2],w/2*.9,col)
        return s
    def dot(s,x,y,r,col=INK,ry=None,rot=0,al=1.):
        t=np.linspace(0,2*math.pi,28,endpoint=False); ry=ry or r; c,n=math.cos(math.radians(rot)),math.sin(math.radians(rot)); X,Y=r*np.cos(t),ry*np.sin(t); s.poly(np.c_[x+X*c-Y*n,y+X*n+Y*c],col,al); return s
def over(bg,a,x=0,y=0,tint=(1,1,1),al=1.):
    """lay a drawn layer over a float or byte picture, with the light of the place on it"""
    h,w=a.shape[:2]; H,W=bg.shape[:2]; x0,y0,x1,y1=max(0,x),max(0,y),min(W,x+w),min(H,y+h)
    if x1<=x0 or y1<=y0: return bg
    m=a[y0-y:y1-y,x0-x:x1-x,3]; r_=np.flatnonzero(m.max(1)); c_=np.flatnonzero(m.max(0))
    if not len(r_): return bg
    x0,x1,y0,y1=x0+c_[0],x0+c_[-1]+1,y0+r_[0],y0+r_[-1]+1
    q=a[y0-y:y1-y,x0-x:x1-x].astype(np.float32); k=q[...,3:]/255*al; r=bg[y0:y1,x0:x1]; v=r.astype(np.float32)*(1-k)+q[...,:3]*np.array(tint,np.float32)*al; bg[y0:y1,x0:x1]=np.clip(v+.5,0,255).astype(np.uint8) if bg.dtype==np.uint8 else v; return bg
