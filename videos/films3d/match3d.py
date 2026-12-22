"""90TH MINUTE: a street match, a parked car, and one bad shot."""
from b3d import *
import numpy as np
DX=-.94; HITP=(DX,-.12,.62)                                     # where the ball meets the door
def ball(infl=True):
    os_=gltf(R4+'ph/football/football.gltf'); o=[x for x in os_ if 'inflated' in x.name][0]
    for x in os_:
        if x is not o: x.hide_render=True
    bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix.Identity(4); o.data.transform(Matrix.Translation((-.15,0,-.11))); return o
def street(night=False):
    world((.16,.17,.24),1.); t=R4+'tex/'; a=imgmat('asphalt',t+'asphalt_02/Diffuse.jpg',.8,scale=.42,nor=t+'asphalt_02/nor_gl.jpg',rgh=t+'asphalt_02/Rough.jpg',box=True); plane('road',60,60,(0,0,0),m=a)
    w=imgmat('wall',t+'red_brick_03/Diffuse.jpg',.9,scale=.55,nor=t+'red_brick_03/nor_gl.jpg',box=True); n=N(w); p=n.pos(); x,y,z=n.xyz(p); nz=n.noise(p,38,3); br=n.ss(nz,.36,.52); wb=n.m('MULTIPLY',n.m('SUBTRACT',n.noise(p,3,2),.5),.07)
    def seg(v,c,a,b,o): return n.m('MULTIPLY',n.ss(n.m('ABSOLUTE',n.m('SUBTRACT',n.m('ADD',v,wb),c)),.050,.028),n.m('MULTIPLY',n.ss(o,a,a+.02),n.ss(o,b+.02,b)))
    g=n.m('MAXIMUM',n.m('MAXIMUM',seg(y,-5.6,0.,1.75,z),seg(y,-2.75,0.,1.75,z)),seg(z,1.75,-5.6,-2.75,y)); n.over(n.m('MULTIPLY',g,br),(.80,.78,.72),.9)
    box('wall',(.3,40,9),(2.55,-2,4.5),w); box('kerb',(1.0,30,.14),(1.95,-2,.07),imgmat('kerb',t+'painted_plaster_wall/Diffuse.jpg',.9,scale=.5,box=True),.02)
    e,ms=car('concept'); dress(ms,(.55,.56,.58),(.014,.014,.016),.24); F=[]
    for m in paints(ms):
        n=N(m); p=n.pos(); q=n.vm('SUBTRACT',p,HITP); d=n.vm('LENGTH',n.vm('MULTIPLY',q,(0,1,1))); v=n.val(0.); ln=None; X_=n.xyz(q)
        for sl,of,fq in((.5,0,30),(-.8,3,26),(.1,7,34)):
            k=n.m('ABSOLUTE',n.m('SUBTRACT',n.m('FRACT',n.m('ADD',n.m('MULTIPLY',n.m('ADD',n.m('ADD',X_[2],n.m('MULTIPLY',X_[1],sl)),n.m('MULTIPLY',n.noise(p,1.6,1),.3)),fq*.5),of*.13)),.5)); s_=n.m('MULTIPLY',n.ss(k,.055,.015),n.ss(n.noise(n.vm('ADD',p,(of,0,0)),7,1),.44,.52)); ln=s_ if ln is None else n.m('MAXIMUM',ln,s_)
        n.over(n.m('MULTIPLY',n.m('MULTIPLY',ln,n.ss(d,.17,.11)),v),(.050,.040,.034),.7,0.,coat=0.); F.append(v)
    area('sun',(-9,-6,3.4),(0,-1,.6),.8,2300,(1,.60,.32)); area('sky',(-3,2,9),(0,-1,0),8,420,(.55,.68,1.)); s=spot('lamp',(1.4,3.2,5.2),(.2,1.2,0),900,70,.7,.12,(1,.72,.42)); return dict(c=camera((-4,-6,1),(0,-1,.6),40,5),b=ball(),F=F,ms=ms)
def put_(b,loc,t,sq=1.,w=6.):
    M=Matrix.Rotation(t*w,4,Vector((.25,1,.1)).normalized()); b.matrix_world=Matrix.Translation(loc)@Matrix.Diagonal((sq,2-sq if sq<1 else 1,2-sq if sq<1 else 1,1))@M
S0=Vector((-6.2,-3.0,.11))
def flight(k): return S0.lerp(Vector((HITP[0]-.11,HITP[1],HITP[2])),k)+Vector((0,0,1.15*4*k*(1-k)*.55))
def pa(s,u,t): s['c'].data.shift_x=.11; put_(s['b'],S0,0); look(s['c'],(-7.35+.15*u,-3.62+.05*u,.26+.05*u),(-3.6,-2.2,.52),tuple(S0),f=6,lens=32)
def pb(s,u,t):                                                  # the shot leaves the ground
    T=.45; k=max(0,(t-T))*.62; s['c'].data.shift_x=.11*(1-sm(u)); put_(s['b'],flight(min(1,k)) if k>0 else S0,k*3,w=9); look(s['c'],(-7.2,-3.57,.31+.05*u),lerp((-3.6,-2.2,.52),(-2.6,-1.6,.75),sm(u)),tuple(flight(min(1,max(0,k)))),f=5,lens=32)
def pc(s,u,t):                                                  # time stops
    k=.40+.50*u; p=flight(k); put_(s['b'],p,k*3+u*.6,w=7); look(s['c'],tuple(p+Vector((-.92+.10*u,-.62-.12*u,-.02))),tuple(p+Vector((.75,.32,-.06))),tuple(p),f=3.2,lens=36)
def dustset():
    s=street(); m=mat('dust',(.17,.125,.085),1.); R=np.random.default_rng(6); s['D']=[]
    for i in range(300): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.0009+.0034*R.random()**3); g=last('d',m); g.scale=(R.uniform(.5,1.4),R.uniform(.4,1.),R.uniform(.35,.9)); g.rotation_euler=R.uniform(0,6,3); a=R.uniform(0,6.28); r=R.uniform(.3,1.6); s['D'].append((g,Vector((-R.uniform(.3,1.5),math.cos(a)*r,math.sin(a)*r+.2))))
    return s
def pd(s,u,t):
    T=.50; k=t-T; c=Vector((-1.118,HITP[1],HITP[2]))                # the door skin, measured with a ray
    if k<0: p=c+Vector((-.11+k*2.2,k*.35,0)); sq=1
    elif k<.45: q=math.sin(math.pi*k/.45); sq=1-.34*q; p=c+Vector((-.11*sq,0,0))
    else: j=k-.45; p=c+Vector((-.11-j*1.0,-j*.35,.18*j-.45*j*j)); sq=1
    put_(s['b'],p,min(t,T)+max(0,k-.45)*.7,sq,w=4)
    for g,v in s['D']: g.hide_render=k<=0 or k>1.15; w=.75*(1-math.exp(-max(0,k)*2.2)); g.location=c+Vector((-.02,v.y*.07,v.z*.07))+v*w*.8+Vector((0,0,-.5*w*w))
    for v in s['F']: setv(v,1. if k>.05 else 0.)
    look(s['c'],(-2.35+.15*u,-1.55+.1*u,.74),(DX,-.16,.60),(DX-.1,-.12,.62),f=4,lens=46)
def pe(s,u,t):
    for v in s['F']: setv(v,1-sm((u-.24)/.46))
    x=-1.55-.55*(1-math.exp(-t*.9)); put_(s['b'],(x,-.95-.3*(1-math.exp(-t*.9)),.11),(1-math.exp(-t*.9))*2,w=3); look(s['c'],(-2.55-.3*u,-1.55-.25*u,.78),(DX,-.13,.50),(DX,-.15,.62),f=6,lens=44)
def pf(s,u,t): put_(s['b'],(-2.55,-2.25,.11),0); look(s['c'],(-5.2-.5*u,-6.1-.2*u,.95),(-.2,-1.2,.62),(-1,-1.5,.5),f=8,lens=40)
SH=dict(a=(3.4,4,9,street,pa),b=(1.5,2,8,street,pb),c=(4.4,2,8,street,pc),d=(2.8,2,8,dustset,pd),e=(4.4,3,9,street,pe),f=(3.6,5,9,street,pf))
if __name__=='__main__': main('match',SH)
