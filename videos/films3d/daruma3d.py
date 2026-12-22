"""DARUMA: knocked down seven times, up eight."""
from b3d import *
import numpy as np
T=R4+'tex/daruma/'
PR=[(0,0),(.16,.004),(.30,.035),(.415,.13),(.462,.27),(.455,.41),(.425,.53),(.425,.66),(.40,.79),(.32,.91),(.18,.985),(0,1.0)]
def daruma(scale=1.,two=None):
    """origin at the centre of the round, weighted belly, so tipping = rolling"""
    p=spline(PR,110); seg=220; n=len(p); v=[];f=[];uv=[]
    for i in range(seg+1):
        a=2*math.pi*i/seg; ang=a-math.pi*1.5                     # front (-Y) = middle of the texture
        for r,z in p:
            th=((a/(2*math.pi)+.75)%1-.5)*2*math.pi*0; g=(i/seg-.5)*2*math.pi; e=(g/.86)**2+((z-.665)/.165)**2; k=sm((1.12-e)/.24); r2=r-.028*k; b=g-math.pi/2; v.append((r2*math.cos(b),r2*math.sin(b),z)); uv.append((i/seg,z))
    for i in range(seg):
        for j in range(n-1): a=i*n+j; f.append((a,a+n,a+n+1,a+1))
    me=bpy.data.meshes.new('daruma'); me.from_pydata(v,[],f); u=me.uv_layers.new()
    for q in me.polygons:
        for l in q.loop_indices: u.data[l].uv=uv[me.loops[l].vertex_index]
    me.shade_smooth(); me.transform(Matrix.Translation((0,0,-.47))); me.transform(Matrix.Scale(scale,4))
    m=mat('lacquer',(1,1,1),.26,0,Coat_Weight=.7,Coat_Roughness=.06); N_=N(m); t=N_.n.new('ShaderNodeTexCoord').outputs['UV']
    def im(x,nc=False): i=N_.n.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(T+x,check_existing=True); i.image.colorspace_settings.name='Non-Color' if nc else 'sRGB'; N_.l.new(t,i.inputs[0]); return i.outputs[0]
    uvx=N_.xyz(t); fr=N_.val(0. if two is None else two); wob=N_.m('MULTIPLY',N_.noise(t,60,3),.012); d=N_.m('ADD',N_.vm('LENGTH',N_.vm('MULTIPLY',N_.vm('SUBTRACT',t,(.5-235/4096,.665+10/2048,0)),(1,.5,0))),wob); f2=N_.ss(d,fr,N_.m('SUBTRACT',fr,.002)); c=N_.mix(f2,im('one.png'),im('two.png')); N_.l.new(c,N_.b.inputs['Base Color'])
    g=im('gold.png',True); N_.l.new(N_.m('MULTIPLY',g,.9),N_.b.inputs['Metallic']); N_.bump(N_.noise(N_.n.new('ShaderNodeTexCoord').outputs['Object'],42/scale,3),.006*scale,.35); o=obj('daruma',me,m); return o,fr
def lean(o,th,az,ground=0,scale=1.,at=(0,0)):
    """tip by th towards azimuth az, rolling on the belly"""
    ax=Vector((-math.sin(az),math.cos(az),0)); M=Matrix.Rotation(th,4,ax); R=.47*scale; o.matrix_world=Matrix.Translation((at[0]+math.cos(az)*R*th*.75,at[1]+math.sin(az)*R*th*.75,ground+R*(1-.10*min(1,abs(th))**2)))@M
def room():
    world((.03,.032,.04),1.); t=R4+'tex/dark_wood/'; m=imgmat('wood',t+'Diffuse.jpg',.35,scale=.30,nor=t+'nor_gl.jpg',box=True); n=N(m); d=n.vm('LENGTH',n.pos()); i=n.b.inputs['Base Color']; n.l.new(n.mix(n.ss(d,1.2,4.6),i.links[0].from_socket,(.0,.0,.0)),i); plane('table',16,16,m=m)
    bpy.ops.mesh.primitive_circle_add(radius=1.15,fill_type='NGON',vertices=128,location=(0,3.2,1.0),rotation=(math.pi/2,0,0)); d=last('disc',None); g=mat('disc',(0,0,0),.6); bsdf(g).inputs['Emission Color'].default_value=(.80,.42,.10,1); bsdf(g).inputs['Emission Strength'].default_value=.30; d.data.materials.append(g)
    area('key',(-2.6,-2.6,3.),(0,0,.5),1.4,190,(1,.90,.78)); area('rim',(2.6,2.2,1.9),(0,0,.5),.6,170,(.60,.76,1.),sy=2.2); area('fill',(2,-3,.9),(0,0,.5),2,28,(1,.85,.7))
def ba(): room(); o,f=daruma(); return dict(c=camera((0,-4,.8),(0,0,.4),60,5),o=o)
def pa(s,u,t): a=-.42+.40*u; lean(s['o'],0,0); look(s['c'],(math.sin(a)*(4.6-.5*u),-math.cos(a)*(4.6-.5*u),.95),(0,0,.40),(0,-.4,.6))
HIT=[.45,1.45,2.35,3.15,3.85,4.45,4.95]
def swing(t,big=.62):
    th=0
    for i,h in enumerate(HIT):
        if t>=h: k=t-h; th=(1 if i%2==0 else -1)*big*math.exp(-k*2.6)*math.sin(k*8.2) if i==len(HIT)-1 or t<HIT[i+1] else th
    return th
def bb(): room(); o,f=daruma(); q=[poly('moon_rock_03',.17) for _ in HIT]; return dict(c=camera((0,-4,.8),(0,0,.4),60,6),o=o,q=q)
def pb(s,u,t):
    lean(s['o'],swing(t),0)
    for i,(h,r) in enumerate(zip(HIT,s['q'])):
        sg=-1 if i%2==0 else 1; k=t-h; r.hide_render=not(-.30<k<.55)
        if k<0: r.location=(sg*(.40-k*11),-.12,.80+k*-.9)
        else: r.location=(sg*(.40+k*3.6),-.12-1.4*k,max(.08,.80+1.3*k-4.9*k*k))
        r.rotation_euler=(t*9+i,t*7,i)
    look(s['c'],(-.25+.5*u,-4.7+.3*u,.92),(0,0,.40),(0,-.4,.6))
def pc(s,u,t):      # the big one, in slow motion: almost flat, then up again
    A=1.36; th=A*sm(u/.40) if u<.40 else (A-.05*math.sin((u-.4)*30)*.6 if u<.52 else A*math.exp(-(u-.52)*7.5)*math.cos((u-.52)*19)); lean(s['o'],th,0)
    look(s['c'],(.15,-4.6+.35*u,.80),(.10,0,.40),(0,-.4,.5))
# d: on the hood
def carset():
    world((.022,.024,.03),1.); stage(rough=.2); e,ms=car('concept'); dress(ms,(.30,.30,.31),(.012,.012,.014),.22); bpy.context.view_layer.update(); sc=bpy.context.scene
    h=sc.ray_cast(bpy.context.view_layer.depsgraph,Vector((.0,-1.35,3)),Vector((0,0,-1)))[1]; o,f=daruma(.36); A=[]
    for m in {q.material for a in ms for q in a.material_slots if q.material}:
        if not m.name.startswith('paint'): continue
        n=N(m); p=n.pos(); a=n.val(0.); A.append(a); f=None
        for i,(x,y) in enumerate(CH):
            r=n.vm('LENGTH',n.vm('MULTIPLY',n.vm('SUBTRACT',p,(x,y,0)),(1,1,0))); r=n.m('ADD',r,n.m('MULTIPLY',n.noise(p,60,2),.016)); k=n.ss(r,.030+.004*i,.022+.004*i); f=k if f is None else n.m('MAXIMUM',f,k)
        n.over(n.m('MULTIPLY',f,a),(.035,.03,.03),.7,0.,coat=0.)
    q=[poly('moon_rock_03',.075) for _ in CH]
    area('top',(0,-.6,3.4),(0,-.8,0),4.2,230,(1,.95,.88),sy=.7); area('side',(4,-3.5,2.0),(0,-1,.7),.7,130,(1,.82,.6),sy=2.5); area('back',(-3.5,3,2),(0,-1,.6),3,150,(.6,.75,1.),sy=.6); return dict(c=camera((2,-4,1.6),(0,-1,.7),60,5),o=o,h=h,A=A,q=q)
CH=[(.56,-1.52),(-.52,-1.66),(.60,-1.12)]
def pd(s,u,t):
    h=s['h']; th=0
    for i,(x,y) in enumerate(CH):
        k=t-(.35+.55*i); r=s['q'][i]; r.hide_render=not(-.35<k<.7); z=h[2]-.02
        if k<0: r.location=(x-k*3.5*(1 if x>0 else -1),y+k*2.5,z-k*3.4)
        else: r.location=(x+k*1.9*(1 if x>0 else -1),y-k*1.1,z+.05+1.9*k-4.9*k*k)
        r.rotation_euler=(t*8,t*6+i,0)
        if k>=0: th=(.30 if i%2 else -.30)*math.exp(-k*2.4)*math.sin(k*9.5)
    for a in s['A']: a.default_value=sm((t-.36)/.04)*(1-sm((t-2.3)/1.5))
    lean(s['o'],th,0,h[2]-.012,.36,(h[0],h[1])); look(s['c'],(1.55-.5*u,-4.15+.2*u,1.62),(.02,-1.3,.74),(0,-1.4,.9),lens=62)
# e: the second eye
def be(): room(); o,f=daruma(); return dict(c=camera((0,-3,.8),(0,0,.5),80,5),o=o,f=f)
def pe(s,u,t): lean(s['o'],0,0); setv(s['f'],.0+.062*sm((u-.16)/.42)); a=-.30+.22*u; look(s['c'],(math.sin(a)*(2.9+.9*sm(u)),-math.cos(a)*(2.9+.9*sm(u)),.80),(0,0,.60-.16*sm(u)),(-.12,-.40,.66))
SH=dict(a=(3.4,4,12,ba,pa),b=(6.2,2,8,bb,pb),c=(3.8,2,8,bb,lambda s,u,t:([setattr(r,'hide_render',True) for r in s['q']],pc(s,u,t))),d=(4.6,2,8,carset,pd),e=(4.6,3,12,be,pe))
if __name__=='__main__': main('daruma',SH)
