"""KINTSUGI: a bowl breaks and is mended with gold; then the same gold on a car."""
from b3d import *
import bmesh, numpy as np
rng=np.random.default_rng(11)
OUTER=[(0,.045),(.20,.045),(.215,0),(.26,0),(.275,.05),(.40,.11),(.55,.27),(.615,.47),(.61,.66),(.605,.74)]; INNER=[(.585,.755),(.565,.74),(.565,.60),(.555,.44),(.47,.26),(.30,.15),(.12,.115),(0,.11)]
SEED=np.array([[math.cos(a)*r,math.sin(a)*r,z] for a,r,z in [(k*2*math.pi/7+rng.uniform(-.3,.3),.6+rng.uniform(-.06,.04),(.62 if k%2 else .34)+rng.uniform(-.1,.1)) for k in range(7)]+[(k*2*math.pi/4+.5+rng.uniform(-.3,.3),.42,.12+rng.uniform(-.02,.06)) for k in range(4)]+[(.9,.66,.72),(3.4,.66,.7),(0,0,.08)]])
def profile(n): return spline(OUTER[:4],n//5)[:-1]+spline(OUTER[3:],n//2)+spline(INNER,n//2)
def glaze(crack=False):
    m=mat('glaze',(.010,.011,.014),.16,0,Coat_Weight=.7,Coat_Roughness=.05); n=N(m); p=n.pos(); k=n.noise(p,9,6); n.over(n.ss(k,.52,.70),(.05,.022,.010),.24); v=None
    if crack:
        w=n.val(0.); r=n.val(9.); c=n.m('ADD',n.attr('crack'),n.m('MULTIPLY',n.m('SUBTRACT',n.noise(p,14,3),.5),.012)); f=n.m('MULTIPLY',n.ss(c,w,n.m('MULTIPLY',w,.55)),n.ss(n.attr('front'),r,n.m('SUBTRACT',r,.08))); g=n.val(0.)
        n.over(f,GOLD,.20,1.,emit=(1,.55,.14),es=g,coat=0.); n.bump(n.m('MULTIPLY',f,.6),.012,.9); v=dict(w=w,r=r,g=g)
    else: n.bump(n.noise(p,30,4),.002,.4)
    return m,v
def bowl_mesh(seg,n,m): 
    o=lathe('bowl',profile(n),m,seg); b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free(); o.data.shade_smooth(); return o
def whole():
    m,v=glaze(True); o=bowl_mesh(420,220,m); a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); a=a.reshape(-1,3)
    d=((a[:,None]-SEED[None])**2).sum(2); i=np.argsort(d,1)[:,:2]; r=np.arange(len(a)); d1,d2=d[r,i[:,0]],d[r,i[:,1]]; c=(d2-d1)/(2*np.linalg.norm(SEED[i[:,0]]-SEED[i[:,1]],axis=1))
    x=o.data.attributes.new('crack','FLOAT','POINT'); x.data.foreach_set('value',c.astype(np.float32)); x=o.data.attributes.new('front','FLOAT','POINT'); x.data.foreach_set('value',np.linalg.norm(a-np.array([.45,-.42,.7]),axis=1).astype(np.float32)); return o,v
def shards():
    m,_=glaze(); clay=bump(mat('clay',(.33,.20,.12),.9),60,.5,.01); src=bowl_mesh(120,70,m); L=[]
    for i,s in enumerate(SEED):
        b=bmesh.new(); b.from_mesh(src.data)
        for j,q in enumerate(SEED):
            if i==j: continue
            r=bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=Vector((s+q)/2),plane_no=Vector(q-s),clear_outer=True); e=[x for x in r['geom_cut'] if isinstance(x,bmesh.types.BMEdge)]
            if e:
                f=bmesh.ops.triangle_fill(b,edges=e,use_beauty=True,use_dissolve=False)
                for x in f['geom']:
                    if isinstance(x,bmesh.types.BMFace): x.material_index=1; x.smooth=False
        if not b.verts: b.free(); continue
        c=sum((v.co for v in b.verts),Vector())/len(b.verts); bmesh.ops.translate(b,verts=b.verts,vec=-c); me=bpy.data.meshes.new('sh'); b.to_mesh(me); b.free(); me.materials.append(m); me.materials.append(clay)
        o=obj(f'sh{i}',me); o['c']=c; r=np.random.default_rng(i+5); d=Vector((c.x,c.y,0)); d=d.normalized() if d.length>.05 else Vector((.2,-.5,0)); L.append((o,c,d,r.uniform(-1,1,6)))
    bpy.data.objects.remove(src); return L
def room(table=True):
    world((.0,.0,.0),.10,'studio_small_08',vis=False)
    if table:
        t=R4+'tex/dark_wood/'; m=imgmat('wood',t+'Diffuse.jpg',.35,scale=.42,nor=t+'nor_gl.jpg',rgh=t+'Rough.jpg',box=True); n=N(m); d=n.vm('LENGTH',n.pos()); f=n.ss(d,1.6,4.2); i=n.b.inputs['Base Color']; n.l.new(n.mix(n.ss(d,.8,3.4,.35,1.),i.links[0].from_socket,(.0,.0,.0)),i); plane('table',12,12,m=m)
    area('key',(-2.2,-1.2,2.6),(0,0,.4),1.3,70,(1,.86,.68),sy=.5); area('rim',(1.8,2.4,1.5),(0,0,.5),.5,55,(.62,.76,1.),sy=2.2); area('top',(.3,.2,3.4),(0,0,.3),.8,26)
    return camera((0,-3,1),(0,0,.35),70,5.6)
# a: the bowl
def ba(): c=room(); o,v=whole(); return dict(c=c,o=o)
def pa(s,u,t): a=-.35+.35*u; look(s['c'],(math.sin(a)*4.7,-math.cos(a)*4.7,1.45-.15*u),(0,0,.22),(0,-.45,.5)); s['o'].rotation_euler[2]=.6
# b: the fall
T0=.30
def bb(): c=room(); o,v=whole(); return dict(c=c,o=o,L=shards())
def pb(s,u,t):
    look(s['c'],(.5-.12*u,-4.9+.15*u,.85),(0,0,.36+.1*sm((t-.3)/1.)),(0,-.4,.4)); f=t<T0; s['o'].hide_render=not f; h=max(0,1.5*(1-(t/T0)**2)); s['o'].location=(0,0,h); s['o'].rotation_euler=(.25*(1-t/T0),.12*(1-t/T0),.6 if 0 else 0)
    k=max(0,t-T0); q=.42*(1-math.exp(-k*3.2))+k*.10                       # time stretches after the hit
    for o,c,d,r in s['L']:
        o.hide_render=f; vz=1.5+1.1*r[0]+(1.1 if c.z>.4 else .2); sp=1.6+.8*r[1]; z=c.z+vz*q-2.6*q*q; o.location=(c.x+d.x*sp*q+.25*r[2]*q,c.y+d.y*sp*q+.25*r[3]*q,max(.06,z)); o.rotation_euler=(r[3]*4*q,r[4]*4*q,r[5]*3*q)
# c: the gold
def bc(): c=room(False); s=bb0(c); return s
def bb0(c): o,v=whole(); return dict(c=c,o=o,v=v,L=shards())
def pc(s,u,t):
    a=-.5+.75*u; look(s['c'],(math.sin(a)*4.6,-math.cos(a)*4.6,1.35),(0,0,.26),(0,-.35,.45)); e=1-sm(u/.56); j=u>=.56; s['o'].hide_render=not j
    for o,c,d,r in s['L']:
        o.hide_render=j; x=e*(1.0+.25*r[1]); o.location=(c.x+d.x*x*.75+r[2]*.12*x,c.y+d.y*x*.75,c.z+x*(.55*(c.z-.35)+.3*r[0])); o.rotation_euler=(r[3]*1.5*e,r[4]*1.5*e,r[5]*1.1*e)
    g=(u-.56)/.44; setv(s['v']['r'],max(.01,sm(g/.75)*1.75)); setv(s['v']['w'],.0165); setv(s['v']['g'],(.10+.75*(1-sm((g-.5)/.5))) if g>0 else 0)
# d: mended
def bd(): c=room(); o,v=whole(); setv(v['w'],.0165); setv(v['g'],.10); return dict(c=c,o=o)
def pd(s,u,t): a=.55-.5*u; look(s['c'],(math.sin(a)*(4.0-.4*u),-math.cos(a)*(4.0-.4*u),1.75-.35*u),(0,0,.36),(.1,-.4,.55)); s['o'].rotation_euler[2]=-.25*u
# e/f: the car
def veins(p):
    n=N(p); q=n.pos(); w=n.vm('ADD',n.vm('SCALE',q,k=1.35),n.vm('SCALE',n.noise(q,1.6,4,True),k=.55)); x=n.n.new('ShaderNodeTexVoronoi'); x.feature='DISTANCE_TO_EDGE'; n.l.new(w,x.inputs['Vector']); x.inputs['Scale'].default_value=1.; W=n.val(.018); R=n.val(9.); d=n.vm('DISTANCE',q,(1.05,-1.75,.7)); f=n.m('MULTIPLY',n.ss(x.outputs[0],W,n.m('MULTIPLY',W,.5)),n.ss(n.m('ADD',d,n.m('MULTIPLY',n.noise(q,3,2),.5)),R,n.m('SUBTRACT',R,.15)))
    n.over(f,GOLD,.2,1.,emit=(1,.52,.12),es=.22,coat=0.); return W,R
def carset(col=(.004,.004,.005)):
    world((.022,.024,.03),1.); stage(bg=(.0,.0,.0),rough=.22); e,ms=car('concept'); p=dress(ms,col,col); w=veins(p); q=next(m for m in {s.material for o in ms for s in o.material_slots if s.material} if m.name.startswith('paint') and m!=p); w2=veins(q)
    area('top',(0,-.3,3.6),(0,-.3,0),5.2,300,(1,.95,.88),sy=.7); area('side',(5,-1.5,1.6),(0,-.5,.6),.5,130,(1,.82,.6),sy=4); area('back',(-3.5,4,2),(0,0,.6),3,160,(.6,.75,1.),sy=.6); return dict(c=camera((4,-5,1.2),(0,0,.5),50,5.6),V=[w,w2],e=e)
def pe(s,u,t):
    a=.62-.16*u; look(s['c'],(math.sin(a)*6.6,-math.cos(a)*6.6,1.55-.25*u),(0,-.25,.38),(.5,-1.6,.6))
    for W,R in s['V']: setv(R,.05+sm(u/.8)*7.5); setv(W,.020)
def pf(s,u,t):
    a=.46-.75*u; look(s['c'],(math.sin(a)*6.2,-math.cos(a)*6.2,1.3-.15*u),(0,-.25,.36),(.2,-1.8,.6))
    for W,R in s['V']: setv(R,max(.01,7.5*(1-sm(u/.55)))); setv(W,.020)
SH=dict(a=(4.0,4,12,ba,pa),b=(2.6,2,8,bb,pb),c=(5.6,3,10,bc,pc),d=(4.0,4,12,bd,pd),e=(4.4,3,10,carset,pe),f=(5.0,3,10,carset,pf))
if __name__=='__main__': main('kintsugi',SH)
