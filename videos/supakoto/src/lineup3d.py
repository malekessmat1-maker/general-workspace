"""Blender (bpy) scene for «مفيش دليل»: a police line-up of the things that scratch cars.
    bv/bin/python lineup3d.py SHOT[,SHOT] [scale%] [samples]
Shots: wide, dim, and {stone,key,ball,cart}_{f,s} (front and side mugshots)."""
import bpy, bmesh, math, sys, random
from mathutils import Vector
R='/home/user/supakoto/r3/'
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; col=S.collection
def mat(name,base,rough=.5,metal=0,**k):
    m=bpy.data.materials.new(name); b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for a,v in k.items(): b.inputs[a].default_value=v
    return m
def img(name,f,rough=.7):
    m=mat(name,(1,1,1),rough); t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(R+'tex/'+f)
    m.node_tree.links.new(t.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); return m
def noise_mat(name,c0,c1,scale,rough,bump):
    m=mat(name,c0,rough); nt=m.node_tree; N=nt.nodes; b=N['Principled BSDF']
    tc=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=12
    r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.68
    r.color_ramp.elements[0].color=(*c0,1); r.color_ramp.elements[1].color=(*c1,1)
    bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.01
    nt.links.new(tc.outputs['Object'],n.inputs['Vector']); nt.links.new(n.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color'])
    nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal']); return m
def obj(name,me,m=None,parent=None,smooth=True):
    o=bpy.data.objects.new(name,me); col.objects.link(o)
    if m: o.data.materials.append(m)
    if parent: o.parent=parent
    if smooth and hasattr(me,'polygons'):
        for p in me.polygons: p.use_smooth=True
    return o
def empty(name,loc):
    o=bpy.data.objects.new(name,None); col.objects.link(o); o.location=loc; return o
def box(name,size,loc,m,parent=None,bev=.004):
    me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=size,verts=b.verts); b.to_mesh(me)
    o=obj(name,me,m,parent,False); o.location=loc
    if bev: x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=3
    return o
def cyl(name,r,h,loc,m,parent=None,rot=(0,0,0),bev=.004):
    me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=True,segments=64,radius1=r,radius2=r,depth=h); b.to_mesh(me)
    o=obj(name,me,m,parent,False); o.location=loc; o.rotation_euler=rot
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    if bev: x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=3; x.limit_method='ANGLE'
    return o
def tube(pts,r,m,parent,cyc=False):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3
    s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=cyc
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new('t',c); col.objects.link(o); o.data.materials.append(m); o.parent=parent; return o

# ---- room
def plane(name,w,h,loc,rot,m):
    me=bpy.data.meshes.new(name); me.from_pydata([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[],[(0,1,2,3)])
    u=me.uv_layers.new()
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=c
    o=obj(name,me,m,None,False); o.location=loc; o.rotation_euler=rot; return o
wl=plane('wall',12,4,(0,0,2),(math.pi/2,0,0),img('wall','wall.png',.75))
for i,uu in enumerate([(-.25,0),(1.25,0),(1.25,1),(-.25,1)]): wl.data.uv_layers[0].data[i].uv=uu
plane('floor',12,8,(0,-4,0),(0,0,0),noise_mat('floor',(.045,.047,.05),(.10,.10,.10),3,.32,.12))
steel=mat('steel',(.62,.63,.65),.24,1); dark=mat('dark',(.02,.02,.022),.45); red=mat('red',(.52,.012,.03),.3)
wood=noise_mat('wood',(.10,.05,.025),(.17,.09,.045),6,.45,.05)
def stool(x,h):
    e=empty('st',(x,-.75,0)); cyl('seat',.19,.045,(0,0,h-.0225),wood,e,bev=.01)
    for i in range(4):
        a=math.pi/4+i*math.pi/2; tube([(.12*math.cos(a),.12*math.sin(a),h-.04),(.2*math.cos(a),.2*math.sin(a),0)],.012,dark,e)
    tube([(.17*math.cos(a),.17*math.sin(a),h*.35) for a in [i*2*math.pi/40 for i in range(40)]],.008,dark,e,True)
X=dict(stone=-1.65,key=-.62,ball=.40,cart=1.62); HS=dict(stone=1.02,key=.86,ball=.62)
G={}
for k in HS: stool(X[k],HS[k]); G[k]=empty(k,(X[k],-.75,HS[k]))
G['cart']=empty('cart',(X['cart'],-.85,0))
# pebble
me=bpy.data.meshes.new('stone'); b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=6,radius=.085); b.to_mesh(me)
o=obj('stone',me,noise_mat('stone',(.10,.095,.088),(.36,.34,.31),26,.62,.35),G['stone']); o.scale=(1.15,.85,.80); o.location=(0,0,.064)
for sc,st in ((.13,.052),(.045,.012)):
    t=bpy.data.textures.new('c','CLOUDS'); t.noise_scale=sc; t.noise_depth=3; d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=st; d.mid_level=.5
# key: a flat outline, extruded and bevelled, standing on its tip
def key_curve():
    c=bpy.data.curves.new('key','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=.0045; c.bevel_depth=.0022; c.bevel_resolution=3
    def sp(pts):
        s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=True
        for p,q in zip(s.points,pts): p.co=(*q,0,1)
    bow=[(.062*math.cos(a)*1.08,.245+.055*math.sin(a)) for a in [math.radians(-68+i*(316/60)) for i in range(61)]]
    blade=[(-.017,.18),(-.017,.022),(0,.0),(.010,.012),(.004,.030),(.017,.042),(.017,.056),(.006,.066),(.006,.074),(.017,.086),(.010,.100),(.003,.106),(.017,.122),(.017,.18)]
    sp(bow[::1]+[( -.017,.19)] if False else [(.017,.192)]+bow+[(-.017,.192)]+blade)
    sp([(.026*math.cos(-a),.262+.017*math.sin(-a)) for a in [i*2*math.pi/36 for i in range(36)]]); return c
kc=key_curve(); o=bpy.data.objects.new('key',kc); col.objects.link(o); o.data.materials.append(mat('brass',(.80,.62,.32),.22,1)); o.parent=G['key']; o.rotation_euler=(math.pi/2,0,0); o.location=(0,0,.004)
tube([(-.010,-.0068,.03),(-.010,-.0068,.175)],.0022,mat('gr',(.30,.22,.10),.4,1),G['key'])
# football: truncated icosahedron, panels puffed
b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=1,radius=1)
b.verts.ensure_lookup_table()
el=(b.verts[0].co-b.verts[0].link_edges[0].other_vert(b.verts[0]).co).length
bmesh.ops.bevel(b,geom=list(b.verts),offset=el/3,offset_type='OFFSET',segments=1,affect='VERTICES')
bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-4); b.faces.ensure_lookup_table()
for f in b.faces: f.material_index=1 if len(f.verts)==5 else 0
r=bmesh.ops.inset_individual(b,faces=list(b.faces),thickness=.028,depth=0)
seam=set(r['faces'])
for f in seam: f.material_index=2
inner=[f for f in b.faces if f not in seam]
for f in inner: f.tag=True
bmesh.ops.subdivide_edges(b,edges=list(b.edges),cuts=5,use_grid_fill=True)
bmesh.ops.triangulate(b,faces=[f for f in b.faces if len(f.verts)>4])
iv={}
for f in b.faces:
    for v in f.verts:
        iv.setdefault(v,True)
        if f.material_index==2: iv[v]=False
for v,i in iv.items(): v.co=v.co.normalized()*(1.0 if i else .972)
me=bpy.data.meshes.new('ball'); b.to_mesh(me); o=obj('ball',me,mat('bw',(.80,.80,.78),.38),G['ball']); me.materials.append(mat('bb',(.014,.014,.016),.35)); me.materials.append(mat('bs',(.05,.05,.05),.8))
o.scale=(.112,)*3; o.location=(0,0,.112); o.rotation_euler=(.35,.2,.4); x=o.modifiers.new('s','SUBSURF'); x.levels=x.render_levels=1
# trolley
e=G['cart']; rnd=random.Random(2)
def P(u,v,z):   # basket: u along the length (0 handle .. 1 nose), v across, z height 0..1
    w=.27-.05*u-(1-z)*.035; return (-.42+.84*u+(1-z)*(.10 if u<.5 else -.06), v*w, .50+z*(.42-.06*u))
for z in [i/6 for i in range(7)]:
    tube([P(0,-1,z),P(1,-1,z),P(1,1,z),P(0,1,z)],.0028 if 0<z<1 else .006,steel,e,True)
for i in range(23):
    u=i/22
    for v in(-1,1): tube([P(u,v,0),P(u,v,1)],.0020,steel,e)
    tube([P(u,-1,0),P(u,1,0)],.0020,steel,e)
for i in range(13):
    v=-1+i/6
    for u in(0,1): tube([P(u,v,0),P(u,v,1)],.0020,steel,e)
for v in(-1,1):
    y=v*.24
    tube([(-.52,y,1.03),(-.44,y,.93),(-.36,y,.50),(-.40,y,.16),(.40,y*.86,.13)],.011,steel,e)
    tube([(.30,y*.8,.50),(-.34,y,.30)],.009,steel,e)
    for xw,yy in((-.40,y),(.40,y*.86)):
        cyl('wh',.058,.026,(xw,yy,.058),dark,e,(math.pi/2,0,0)); cyl('hub',.02,.032,(xw,yy,.058),steel,e,(math.pi/2,0,0)); tube([(xw,yy,.06),(xw,yy,.14)],.009,steel,e)
cyl('handle',.019,.54,(-.52,0,1.03),red,e,(math.pi/2,0,0))
tube([(-.40,-.24,.16),(-.40,.24,.16)],.009,steel,e); tube([(.40,-.2,.13),(.40,.2,.13)],.009,steel,e)
e.rotation_euler=(0,0,math.radians(-118))
# name boards
for k in X:
    z={'stone':.70,'key':.54,'ball':.30,'cart':.30}[k]; w=.40
    yb=-1.02 if k!='cart' else -1.42
    o=box('bd',(w,.012,.24),(X[k],yb,z),dark,bev=.003); o.rotation_euler=(-.10,0,0)
    q=plane('pl',w-.01,.23,(X[k],yb-.0075,z+.0006),(math.pi/2-.10,0,0),img('b'+k,k+'.png',.5))
    if k!='cart': tube([(X[k]-.12,yb+.01,z+.1),(X[k]-.10,-.90,HS[k]-.03)],.003,dark,None); tube([(X[k]+.12,yb+.01,z+.1),(X[k]+.10,-.90,HS[k]-.03)],.003,dark,None)
# ---- light
def area(loc,rot,size,power,color=(1,1,1),sy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.color=color; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); col.objects.link(o); o.location=loc; o.rotation_euler=rot; return o
tops=[area((X[k],-1.15,3.0),(math.radians(-8),0,0),.34,44,(1,.93,.82)) for k in X]
for t in tops: t.data.spread=math.radians(74)
rim=area((3.6,-2.6,2.2),(math.radians(62),0,math.radians(52)),1.0,26,(.55,.75,1))
fill=area((-3.4,-3.4,1.4),(math.radians(80),0,math.radians(-46)),1.6,14,(.75,.86,1))
flash=area((0,-4.2,1.7),(math.radians(84),0,0),.35,0,(.94,.97,1))
w=bpy.data.worlds.new('w'); S.world=w; w.node_tree.nodes['Background'].inputs[0].default_value=(.012,.014,.018,1)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('c')); col.objects.link(cam); S.camera=cam
def look(loc,tgt,lens,dof=None,f=4):
    cam.location=loc; cam.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); cam.data.lens=lens
    cam.data.dof.use_dof=dof is not None
    if dof: cam.data.dof.focus_distance=dof; cam.data.dof.aperture_fstop=f
S.render.engine='CYCLES'; c=S.cycles; c.samples=int(sys.argv[3]) if len(sys.argv)>3 else 160; c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.use_denoising=True; c.max_bounces=6
S.render.resolution_x,S.render.resolution_y=2496,1404; S.render.resolution_percentage=int(sys.argv[2]) if len(sys.argv)>2 else 100
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - High Contrast'
S.render.image_settings.file_format='PNG'
bpy.context.view_layer.update()
OWN={}
for o in S.objects:                          # which suspect does each prop belong to
    if o.type in('MESH','CURVE') and o.name not in('wall','floor'):
        cx=sum((o.matrix_world@Vector(c)).x for c in o.bound_box)/8; OWN[o]=min(X,key=lambda k:abs(X[k]-cx))
for shot in sys.argv[1].split(','):
    for o,k in OWN.items(): o.hide_render=shot[:2]!='on' and k!=shot.split('_')[0]
    for k in G: G[k].rotation_euler=(0,0,math.radians(-118 if k=='cart' else -16 if k=='key' else 0))
    flash.data.energy=0; rim.data.energy=20; fill.data.energy=7
    for t in tops: t.data.energy=44
    if shot[:2]=='on':                       # on0..on4: the lamps come on one by one
        look((0,-6.1,1.35),(0,-.4,.98),40); n=int(shot[2])
        for i,t in enumerate(tops): t.data.energy=44 if i<n else 0
        fill.data.energy=1.2+1.2*n; rim.data.energy=6+3*n
    else:
        k,v=shot.split('_'); flash.data.energy=30; flash.location.x=X[k]-.5
        zt,ds,ln={'stone':(.86,2.3,58),'key':(.80,2.4,56),'ball':(.52,2.4,56),'cart':(.62,3.7,44)}[k]
        ox=.19*36/ln*ds
        look((X[k]+ox,-.8-ds,zt+.10),(X[k]+ox,-.8,zt),ln,ds-.02,5.6)
        if v=='s': G[k].rotation_euler=(0,0,math.radians(-180 if k=='cart' else (62 if k=='key' else 90)))
    S.render.filepath=R+f'out/{shot}.png'; bpy.ops.render.render(write_still=True); print('done',shot,flush=True)
