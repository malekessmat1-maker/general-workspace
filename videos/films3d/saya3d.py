"""SAYA: the finest sword spends its life covered. A car gets a sheath nobody can see."""
from b3d import *
import numpy as np
LZ=1.003
def katana(): 
    o=[x for x in gltf(R4+'ph/antique_katana_01/antique_katana_01.gltf') if x.type=='MESH'][0]; bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix.Identity(4); return o
def info(o):
    a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); a=a.reshape(-1,3); return a

R=4.4; Z0=.15                                       # the blade is an arc of this circle, so the sheath slides along it by turning about its centre
def cx(z): return (z-Z0)**2/(2*R)-.001
def tube(name,z0,z1,rx,ry,m,seg=40,n=60,cap=True):
    v=[];f=[]; Zs=np.linspace(z0,z1,n)
    for z in Zs:
        k=1. if not cap else min(1,math.sqrt(max(0,1-max(0,(z-(z1-.018))/.018)**2))+.02)
        for i in range(seg): a=2*math.pi*i/seg; c,s=math.cos(a),math.sin(a); v.append((cx(z)+rx*k*abs(c)**.85*np.sign(c),ry*k*abs(s)**.85*np.sign(s),z))
    for j in range(n-1): f+=[(j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i) for i in range(seg)]
    if cap: f.append(tuple(range((n-1)*seg,n*seg)))
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,q)) for q in v],[],f); me.validate(); me.shade_smooth(); return obj(name,me,m)
def sword(sheath=True):
    root=bpy.data.objects.new('root',None); bpy.context.scene.collection.objects.link(root); k=katana(); k.parent=root; for_=k.data.materials[0]; root.rotation_euler=(0,math.pi/2,0)
    b=bsdf(for_); r=b.inputs['Roughness']; n=N(for_); q=r.links[0].from_socket; n.l.new(n.m('MULTIPLY',q,.62),r)
    piv=None
    if sheath:
        piv=bpy.data.objects.new('piv',None); bpy.context.scene.collection.objects.link(piv); piv.parent=root; piv.location=(R-.001,0,Z0)
        lac=mat('lacquer',(.006,.006,.008),.10,0,Coat_Weight=1.,Coat_Roughness=.02); n=N(lac); t=n.n.new('ShaderNodeTexCoord').outputs['Object']; x=n.xyz(t); q=n.vm('MULTIPLY',t,(1,1,1)); dust=n.ss(n.noise(q,900,1),.66,.70); band=n.ss(n.m('ADD',x[2],n.m('MULTIPLY',n.noise(q,30,3),.10)),.34,.16); n.over(n.m('MULTIPLY',dust,band),GOLD,.25,1.)
        gold=mat('g',GOLD,.18,1.); horn=mat('horn',(.02,.015,.012),.2,0,Coat_Weight=1.); cord=bump(mat('cord',(.10,.012,.015),.8),900,.6,.002)
        P=[tube('saya',.034,.735,.0225,.0135,lac),tube('koi',.030,.046,.0240,.0148,gold,cap=False,n=6),tube('mouth',.0305,.0315,.0238,.0146,horn,n=3)]
        P.append(tube('kuri',.118,.128,.0236,.0145,gold,cap=False,n=5))
        for i in range(7):
            z=.150+i*.0062; bpy.ops.mesh.primitive_torus_add(major_radius=1,minor_radius=.13,major_segments=48,minor_segments=10); o=last('c',cord,True); o.scale=(.0245,.0155,.024); o.location=(cx(z),0,z); P.append(o)
        for o in P: o.location=Vector(o.location)-Vector((R-.001,0,Z0)); o.parent=piv
    return root,piv
def slide(piv,s): piv.rotation_euler[1]=-s/R if 0 else -s/R*-1
def dark(): world((0,0,0),.05,'studio_small_08',vis=False)
# a: light travels down the edge
def ba(): dark(); r,p=sword(False); r.rotation_euler=(math.radians(8),math.pi/2,0); a=area('run',(0,-.25,.5),(0,0,0),.05,5.5,(1,.95,.88),sy=.35); b=area('rim',(.3,.5,.3),(.3,0,0),1.2,6,(.55,.7,1.),sy=.08); area('low',(.4,-.6,-.3),(.4,0,0),1.5,1.3,(.7,.8,1.),sy=.05); c=camera((.4,-.5,.05),(.4,0,0),70,11); return dict(c=c,a=a)
def pa(s,u,t): x=.12+.42*u; look(s['c'],(x+.26,-.46,.075),(x+.02,0,-.030),(x+.04,0,0)); s['a'].location=(x-.25+.7*sm(u),-.20,.34); aim(s['a'],(x+.05,0,0))
# b: into the sheath
def bb(): dark(); r,p=sword(); area('k',(-.1,-.5,.8),(.1,0,0),.9,9,(1,.88,.72),sy=.12); area('r',(.3,.8,.35),(.2,0,0),1.6,8,(.5,.68,1.),sy=.1); area('f',(.1,-1.2,-.1),(.1,0,0),1.2,1.2,(1,.8,.6),sy=.1); return dict(c=camera((.1,-1,.1),(0,0,0),70,4),p=p)
def pb(s,u,t):
    k=(u/.80); d=.70*(1-sm(k)) if k<1 else 0; d=d+.004*math.sin((k-1)*30)*math.exp(-(k-1)*18) if k>1 else d; slide(s['p'],d-.021); x=.03+.24*(1-sm(u)); look(s['c'],(x-.10,-.80+.10*u,.13),(x,0,-.035),(x-.03,0,0))
# c: at rest
def bc():
    dark(); r,p=sword(); slide(p,-.021); r.location=(0,0,.235); w=mat('stand',(.05,.018,.010),.22,0,Coat_Weight=.6); g=mat('g2',GOLD,.2,1.)
    box('base',(.66,.15,.022),(.17,0,.011),w,.006)
    for x in(-.06,.40):
        zt=.235-cx(x)-.020; box('leg',(.026,.05,zt-.03),(x,.0,.022+(zt-.03)/2),w,.004); box('fork1',(.026,.014,.07),(x,-.024,zt+.004),w,.004); box('fork2',(.026,.014,.07),(x,.024,zt+.004),w,.004)
    stage((.012,.010,.010),.18,.6,1.7,at=(.17,0)); area('k',(-.5,-.6,1.),(.2,0,.2),1.1,18,(1,.86,.7),sy=.2); area('r',(.5,.9,.6),(.2,0,.2),1.9,22,(.5,.68,1.),sy=.12)
    bpy.ops.mesh.primitive_cylinder_add(radius=.27,depth=.01,location=(.20,.75,.31),rotation=(math.pi/2,0,0),vertices=128); d=last('sun',None); m=mat('sun',(0,0,0),.6); bsdf(m).inputs['Emission Color'].default_value=(.75,.045,.03,1); bsdf(m).inputs['Emission Strength'].default_value=.55; d.data.materials.append(m)
    return dict(c=camera((.2,-1.5,.3),(.2,0,.2),60,4))
def pc(s,u,t): a=-.28+.5*u; look(s['c'],(.20+math.sin(a)*2.05,-math.cos(a)*2.05,.36-.06*u),(.20,0,.165),(.15,0,.235))
# d/e: the car takes its sheath, nose to tail
def carset():
    world((.022,.024,.03),1.); stage(rough=.2); e,ms=car('concept'); col=(.012,.035,.10); dress(ms,col,(.010,.010,.012)); F=n_=[]
    for m in {s.material for o in ms for s in o.material_slots if s.material}:
        if not m.name.startswith('paint'): continue
        n=N(m); y=n.xyz(n.pos())[1]; f=n.val(-3.); F.append(f); bare=n.ss(y,n.m('SUBTRACT',f,.004),n.m('ADD',f,.004)); base=tuple(bsdf(m).inputs['Base Color'].default_value)[:3]
        sc=n.ss(n.noise(n.vm('MULTIPLY',n.pos(),(6,40,40)),2.,5),.60,.66); n.over(bare,tuple(x*1.7+.035 for x in base),.46,.05,coat=0.); n.over(n.m('MULTIPLY',bare,sc),(.16,.17,.18),.6,0.)
        ln=n.m('MULTIPLY',n.ss(n.m('ABSOLUTE',n.m('SUBTRACT',y,f)),.016,.004),1.); n.over(ln,GOLD,.3,0.,emit=(1,.55,.16),es=3.2)
    area('top',(0,-.3,3.6),(0,-.3,0),5.2,320,(1,.95,.88),sy=.7); area('side',(5,-1.5,1.6),(0,-.5,.6),.5,150,(1,.82,.6),sy=4); area('back',(-3.5,4,2),(0,0,.6),3,160,(.6,.75,1.),sy=.6); g=area('g',(1.6,0,.5),(0,0,.5),1.2,0,(1,.55,.16)); return dict(c=camera((4,-5,1.2),(0,0,.5),50,5.6),F=F,g=g)
def front(s,y):
    for f in s['F']: setv(f,y)
def pd(s,u,t): a=.95-.25*u; look(s['c'],(math.sin(a)*6.7,-math.cos(a)*6.7,1.35),(0,-.1,.38),(.8,-.6,.6)); front(s,-2.5+5.2*sm((u-.12)/.8))
def pe(s,u,t): y=1.2-1.9*u; look(s['c'],(3.0,y-1.9,.95),(.2,y+.1,.50),(.8,y,.6),lens=46); front(s,9)
SH=dict(a=(4.2,3,14,ba,pa),b=(4.0,2,12,bb,pb),c=(4.6,4,14,bc,pc),d=(5.4,3,10,carset,pd),e=(4.4,4,10,carset,pe))
if __name__=='__main__': main('saya',SH)
