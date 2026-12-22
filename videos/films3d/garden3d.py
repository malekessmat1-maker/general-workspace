"""THE GARDEN: raked sand that forgets every mark."""
from b3d import *
import numpy as np
SW=None
def sandmat():
    t=R4+'tex/aerial_sand/'; m=mat('sand',(.62,.57,.49),.95); n=N(m); p=n.pos(); g=n.noise(p,420,2); h=n.noise(p,2.2,3); c=n.mix(n.ss(g,.3,.7),(.50,.45,.38),(.74,.69,.60)); c=n.mix(n.ss(h,.35,.7,0,.35),c,(.44,.40,.35)); n.l.new(c,n.b.inputs['Base Color']); n.bump(g,.004,.55); return m
class Sand:
    """a height field we can rake, dent and mend"""
    def __init__(s,sx,sy,nx,ny):
        x=np.linspace(-sx/2,sx/2,nx); y=np.linspace(-sy/2,sy/2,ny); s.X,s.Y=np.meshgrid(x,y); s.nx,s.ny=nx,ny
        i=np.arange((nx-1)*(ny-1)); q=i+i//(nx-1); F=np.stack([q,q+1,q+nx+1,q+nx],1); me=bpy.data.meshes.new('sand'); me.vertices.add(nx*ny); me.loops.add(F.size); me.polygons.add(len(F)); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.foreach_set('loop_start',np.arange(len(F))*4); s.co=np.stack([s.X,s.Y,s.X*0],2).astype(np.float32); s.me=me; me.vertices.foreach_set('co',s.co.ravel()); me.update(calc_edges=True); me.shade_smooth(); s.o=obj('sand',me,sandmat())
    def set(s,h): s.co[...,2]=h; s.me.vertices.foreach_set('co',s.co.ravel()); s.me.update()
def ridge(d,p): u=(d/p)%1; q=1-np.abs(2*u-1); return (q*q*(3-2*q))**.8          # soft triangular furrows
def blur(a,k):
    f=np.exp(-2*(np.pi*k)**2*(np.fft.fftfreq(a.shape[0])[:,None]**2+np.fft.fftfreq(a.shape[1])[None]**2)); b=np.fft.ifft2(np.fft.fft2(a)*f).real; return b/b.std()
def sst(x,a,b): u=np.clip((x-a)/(b-a),0,1); return u*u*(3-2*u)
def sun(e=3.2,loc=(-5,-1.5,2.6),to=(0,0,0),col=(1,.86,.68)): a=area('sun',loc,to,.5,e,col); return a
def stones(L):
    for i,(k,sc,loc,rot) in enumerate(L):
        o=poly(k,sc,loc,rot)
# a: the rake (metres; tines 0.12 apart)
P=.12
def rake(tines=9):
    r=bpy.data.objects.new('rake',None); bpy.context.scene.collection.objects.link(r); w=imgmat('rw',R4+'tex/dark_wood/Diffuse.jpg',.5,scale=.8,box=True); n=N(w)
    L=[box('head',(P*tines+.06,.07,.09),(0,0,.19),w,.012)]+[box('t',(.034,.034,.19),((i-(tines-1)/2)*P,0,.07),w,.008) for i in range(tines)]; h=cyl('handle',.021,2.6,(0,1.14,.86),w,rot=(math.radians(-59.5),0,0)); L+=[h]
    for o in L: o.parent=r
    return r
def lines(X): return .027*ridge(X+P/2,P)
def ba():
    world((.10,.12,.16),1.); s=Sand(5,6,760,760); R=np.random.default_rng(2); rough=blur(R.normal(0,1,s.X.shape),9)*.011+blur(R.normal(0,1,s.X.shape),34)*.016
    area('sun',(-4,1.5,1.7),(0,0,0),.4,420,(1,.80,.58)); area('sky',(2,2,4),(0,0,0),4,60,(.6,.75,1)); return dict(c=camera((1,-2,1),(0,0,0),50,4),s=s,r=rake(),rough=rough)
def pa(s,u,t):
    y0=-1.15+2.0*u; X,Y=s['s'].X,s['s'].Y; w=sst(y0-Y,-.02,.10)*(np.abs(X)<P*4.62); lip=.035*np.exp(-((Y-y0-.05)/.05)**2)*(np.abs(X)<P*4.7); old=np.where(np.abs(X)>P*4.5,lines(X),0); base=np.where(np.abs(X)<=P*4.5,s['rough'],lines(X)); s['s'].set(base*(1-w)+lines(X)*w+lip); s['r'].location=(0,y0+.02,.0); look(s['c'],(1.25-.3*u,-2.6+.9*u,.80),(.05,y0*.55+.12,.02),(0,y0,.05))
# b: the garden from above
def rings(X,Y,C,p,rmax):
    h=.5*ridge(X,p); k=np.ones_like(X)
    for (cx,cy,ax,ay,rr) in C:
        d=np.sqrt(((X-cx)/ax)**2+((Y-cy)/ay)**2)*min(ax,ay); e=d-min(ax,ay); m=e<rr; h=np.where(m&(e>-.05),.5*ridge(e,p),h); edge=np.abs(e-rr); h=np.where(edge<p*.35,h*.35,h); h=np.where(e<=0,0,h)
    return h*p*.62
ROCKS=[(-1.6,.7,.62,.46,.95),(1.7,-.75,.44,.36,.75)]
def bb():
    world((.10,.12,.16),1.); s=Sand(9,6,1300,880); s.set(rings(s.X,s.Y,ROCKS,.105,1)); area('sun',(-6,3,2.6),(0,0,0),.5,900,(1,.80,.58)); area('sky',(3,2,6),(0,0,0),5,90,(.6,.75,1)); poly('namaqualand_boulder_02',1.25,(-1.6,.7,.16),(0,0,.5)); poly('boulder_01',.92,(1.7,-.75,.12),(0,0,2.)); return dict(c=camera((0,0,8),(0,0,0),50),s=s)
def pb(s,u,t): c=s['c']; c.location=(.2-.3*u,-1.6+.5*u,6.4-.7*u); aim(c,(0,-.15,0))
# c: a stone lands
def bc():
    world((.10,.12,.16),1.); s=Sand(4.6,4.6,1100,1100); s.o.location=(0,.9,0); area('sun',(-4,1.5,1.7),(0,0,0),.4,380,(1,.80,.58)); area('sky',(2,2,4),(0,0,0),4,50,(.6,.75,1)); o=poly('moon_rock_03',.17,(0,0,1)); m=mat('grain',(.62,.57,.49),.95); G=[]; R=np.random.default_rng(3)
    for i in range(150): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.004+.007*R.random()**2); g=last('g',m); a=R.uniform(0,6.28); v=R.uniform(.5,1.7); G.append((g,math.cos(a)*v*.55,math.sin(a)*v*.55,R.uniform(.8,2.3)))
    return dict(c=camera((0,-2,.6),(0,0,0),70,3.5),s=s,o=o,G=G)
TH=.42
def crater(X,Y,k,cx=0,cy=0,r0=.17): r=np.hypot(X-cx,Y-cy); return r,(-.050*np.exp(-(r/(r0*.62))**2)+.030*np.exp(-((r-r0)/(.05))**2))*k,1-np.exp(-(r/(r0*1.05))**4)
def pc(s,u,t):
    X,Y=s['s'].X,s['s'].Y+.9; k=max(0,t-TH); q=1-math.exp(-k*9); r,h,keep=crater(X,Y,q); s['s'].set(lines(X)*(1-(1-keep)*q)+h); z=1.5*(1-(t/TH)**2) if t<TH else 0; s['o'].location=(0,0,max(.035,z+.035)); s['o'].rotation_euler=(min(t,TH)*5,min(t,TH)*3,0)
    w=.55*k
    for g,vx,vy,vz in s['G']: zz=vz*w-3.2*w*w; g.hide_render=k<=0; g.location=(vx*w+vx*.09,vy*w+vy*.09,max(.03,zz+.03))
    look(s['c'],(.35-.12*u,-1.55+.2*u,1.02),(0,-.05,.0),(0,-.03,.03))
# d: the car is the stone. The marks around it heal
CAR=(0,0,1.02,2.32,1.9)
MK=[(-1.9,1.3,.26),(1.95,-.4,.30),(-2.0,-1.7,.22),(1.75,2.2,.24),(2.6,-2.3,.28),(-2.9,.1,.24)]
def bd():
    world((.10,.12,.16),1.); s=Sand(12,9,1500,1125); qx=np.abs(s.X)-.62; qy=np.abs(s.Y)-1.78; e_=np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-.46; base=np.where(e_<0,0,np.where(e_<1.62,ridge(e_,.15),ridge(s.X,.15)))*np.where(np.abs(e_-1.62)<.05,.3,1)*.040; area('sun',(-7,4,6.0),(0,0,0),.6,2300,(1,.80,.58)); area('sky',(3,2,8),(0,0,0),6,200,(.6,.75,1)); e,ms=car('concept'); dress(ms,(.006,.006,.008),(.006,.006,.008)); e.location=(0,0,.015)
    rx=1+e_/1.2; return dict(c=camera((0,0,12),(0,0,0),50),s=s,b=base,rx=rx)
def pd(s,u,t):
    X,Y=s['s'].X,s['s'].Y; h=s['b'].copy(); fr=.6+3.6*sm((u-.42)/.46)
    for i,(cx,cy,r0) in enumerate(MK):
        q=sm((t-.15-.17*i)/.12)
        if q<=0: continue
        r,c,keep=crater(X,Y,q,cx,cy,r0); heal=sst(fr-s['rx'],-.12,.25); a=q*(1-heal); h=h*(1-(1-keep)*a)+c*1.5*(1-heal)
    wave=.05*np.exp(-((s['rx']-fr)/.07)**2)*(1 if .42<u<.9 else 0); s['s'].set(h+wave*(s['rx']>1.08)); c=s['c']; c.location=(1.9-1.2*u,-5.6+.5*u,13.6-.8*u); aim(c,(.15,-.75,0))
# e: the paint itself
def be():
    world((.022,.024,.03),1.); stage(rough=.2); e,ms=car('concept'); dress(ms,(.006,.006,.008),(.006,.006,.008)); A=[]
    for m in {q.material for o in ms for q in o.material_slots if q.material}:
        if not m.name.startswith('paint'): continue
        n=N(m); p=n.pos(); a=n.val(1.); A.append(a); x=n.xyz(p); fr=n.val(0.); A[-1]=(a,fr); ln=None
        for sl,of,fq in((.55,0,38),(-.9,3,31),(.12,7,27),(1.7,11,24)):
            v=n.m('ADD',n.m('ADD',x[2],n.m('MULTIPLY',x[1],sl)),n.m('MULTIPLY',n.noise(p,1.4,1),.25)); k=n.m('ABSOLUTE',n.m('SUBTRACT',n.m('FRACT',n.m('ADD',n.m('MULTIPLY',v,fq*.22),of*.13)),.5)); g=n.ss(n.noise(n.vm('ADD',p,(of,0,0)),2.6,1),.52,.60); s=n.m('MULTIPLY',n.ss(k,.0075,.002),g); ln=s if ln is None else n.m('MAXIMUM',ln,s)
        f=n.m('MULTIPLY',ln,n.ss(x[1],n.m('SUBTRACT',fr,.12),n.m('ADD',fr,.12))); n.over(f,(.50,.52,.55),.6,0.,coat=0.)
    area('top',(0,-.3,3.6),(0,-.3,0),5.2,320,(1,.95,.88),sy=.9); area('side',(5,-1.0,1.6),(0,-.5,.6),.9,260,(1,.80,.58),sy=4); area('back',(-3.5,4,2),(0,0,.6),3,160,(.6,.75,1.),sy=.6); return dict(c=camera((4,-5,1.2),(0,0,.5),50,5.6),A=A)
def pe(s,u,t):
    look(s['c'],(3.3-.35*u,-2.1+.5*u,1.10),(.45,-.55+.35*u,.42),(.9,-.5,.6),lens=52)
    for a,f in s['A']: f.default_value=-2.4+4.4*sm((u-.22)/.6)
SH=dict(a=(4.4,3,8,ba,pa),b=(3.6,5,8,bb,pb),c=(2.6,2,8,bc,pc),d=(5.6,3,8,bd,pd),e=(4.6,3,10,be,pe))
if __name__=='__main__': main('garden',SH)
