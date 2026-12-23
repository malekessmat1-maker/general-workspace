"""Shared Blender (bpy, Cycles CPU) helpers for the object films."""
import bpy, math, os, sys, time, random
from mathutils import Vector, Matrix, Euler
R4='/home/user/supakoto/r4/'; KH='/home/user/khronosgroup/gltf-sample-assets/Models/'; OUT=R4+'out/'
S=None
def reset(w=1600,h=900,spp=24,thr=.05,bounces=5,trans=6,look='AgX - Medium High Contrast',blur=False):
    global S
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; r=S.render; r.engine='CYCLES'; c=S.cycles; c.device='CPU'
    r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; r.fps=30; c.samples=spp; c.adaptive_threshold=thr; c.use_adaptive_sampling=True
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='FAST'; c.max_bounces=bounces; c.diffuse_bounces=2; c.glossy_bounces=min(4,bounces); c.transmission_bounces=trans; c.transparent_max_bounces=12
    c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; r.use_persistent_data=True; r.use_motion_blur=blur; r.motion_blur_shutter=.45
    S.view_settings.view_transform='AgX'; S.view_settings.look=look; r.image_settings.file_format='JPEG'; r.image_settings.quality=96
    S.world=bpy.data.worlds.new('w')
    if os.environ.get('THR'): r.threads_mode='FIXED'; r.threads=int(os.environ['THR'])
    return S
def world(col=(0,0,0),s=1.0,hdr=None,rot=0,vis=True):
    w=S.world; bgcol=(0,0,0)
    try: w.use_nodes=True
    except Exception: pass
    n=w.node_tree.nodes; l=w.node_tree.links; n.clear(); o=n.new('ShaderNodeOutputWorld'); b=n.new('ShaderNodeBackground'); b.inputs[1].default_value=s; b.inputs[0].default_value=(*col,1)
    if hdr:
        e=n.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(R4+f'hdr/{hdr}.hdr'); m=n.new('ShaderNodeMapping'); t=n.new('ShaderNodeTexCoord'); m.inputs['Rotation'].default_value[2]=rot; l.new(t.outputs['Generated'],m.inputs[0]); l.new(m.outputs[0],e.inputs[0]); l.new(e.outputs[0],b.inputs[0])
    if vis and not hdr and sum(col)>0: vis=False      # a flat ambient light is never seen as a grey backdrop
    else: bgcol=col
    if vis: l.new(b.outputs[0],o.inputs[0])
    else:                                   # lights the scene, but the camera sees black
        p=n.new('ShaderNodeLightPath'); mx=n.new('ShaderNodeMixShader'); k=n.new('ShaderNodeBackground'); k.inputs[0].default_value=(*bgcol,1); k.inputs[1].default_value=1; l.new(p.outputs['Is Camera Ray'],mx.inputs[0]); l.new(b.outputs[0],mx.inputs[1]); l.new(k.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],o.inputs[0])
    return b
def mat(name,col=(.8,.8,.8),rough=.5,metal=0.,**k):
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def bsdf(m): return next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
def imgmat(name,path,rough=.6,metal=0.,box=None,scale=1,nor=None,rgh=None,noncolor=False,emit=0,**k):
    m=mat(name,(1,1,1),rough,metal,**k); n=m.node_tree.nodes; l=m.node_tree.links; b=bsdf(m); t=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; l.new(t.outputs['Object' if box else 'UV'],mp.inputs[0])
    def im(p,nc=False):
        i=n.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(p,check_existing=True); i.image.colorspace_settings.name='Non-Color' if nc else 'sRGB'; l.new(mp.outputs[0],i.inputs[0])
        if box: i.projection='BOX'; i.projection_blend=.2
        return i
    i=im(path); l.new(i.outputs[0],b.inputs['Base Color']); 
    if emit: l.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    if rgh: l.new(im(rgh,True).outputs[0],b.inputs['Roughness'])
    if nor: nm=n.new('ShaderNodeNormalMap'); l.new(im(nor,True).outputs[0],nm.inputs[1]); l.new(nm.outputs[0],b.inputs['Normal'])
    return m
def bump(m,scale=200,strength=.1,dist=.001,detail=4,rough=False):
    n=m.node_tree.nodes; l=m.node_tree.links; x=n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; t=n.new('ShaderNodeTexCoord'); l.new(t.outputs['Object'],x.inputs[0]); b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=strength; b.inputs['Distance'].default_value=dist; l.new(x.outputs[0],b.inputs['Height']); l.new(b.outputs[0],bsdf(m).inputs['Normal']); return m
def obj(name,me,m=None,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1),parent=None):
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.scale=scale if hasattr(scale,'__len__') else (scale,)*3
    if m and me and hasattr(me,'materials'): me.materials.clear(); me.materials.append(m)
    if parent: o.parent=parent
    return o
def last(name,m,smooth=False,angle=None):
    o=bpy.context.object; o.name=name
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if smooth: o.data.shade_smooth()
    return o
def box(name,size,loc=(0,0,0),m=None,bev=0,rot=(0,0,0),seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=last(name,m); o.data.transform(Matrix.Diagonal((*size,1)))
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; o.data.shade_smooth(); w=o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def plane(name,sx,sy,loc=(0,0,0),rot=(0,0,0),m=None):
    bpy.ops.mesh.primitive_plane_add(size=1,location=loc,rotation=rot); o=last(name,m); o.data.transform(Matrix.Diagonal((sx,sy,1,1))); return o
def cyl(name,r,h,loc=(0,0,0),m=None,seg=64,rot=(0,0,0),r2=None,bev=0):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=loc,rotation=rot,vertices=seg)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=h,location=loc,rotation=rot,vertices=seg)
    o=last(name,m,True)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.limit_method='ANGLE'
    o.modifiers.new('w','WEIGHTED_NORMAL') if bev else o.data.set_sharp_from_angle(angle=.7); return o
def lathe(name,prof,m=None,seg=128,loc=(0,0,0)):
    """revolve a list of (r,z) about z"""
    v=[];f=[];uv=[];n=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg; v+=[(r*math.cos(a),r*math.sin(a),z) for r,z in prof]
    for i in range(seg):
        for j in range(n-1): a=i*n+j; b=((i+1)%seg)*n+j; f.append((a,b,b+1,a+1)); uv+=[(i/seg,j/(n-1)),((i+1)/seg,j/(n-1)),((i+1)/seg,(j+1)/(n-1)),(i/seg,(j+1)/(n-1))]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); u=me.uv_layers.new()
    for i,c in enumerate(uv): u.data[i].uv=c
    me.validate(); me.shade_smooth(); o=obj(name,me,m,loc); bpy.context.view_layer.objects.active=o; return o
def spline(pts,n=60):
    """Catmull-Rom through (r,z) points"""
    import numpy as np
    P=np.array([pts[0],*pts,pts[-1]],float); o=[]
    k=len(pts)-1
    for s in range(k):
        for u in np.linspace(0,1,max(2,n//k),endpoint=False):
            a,b,c,d=P[s:s+4]; o.append(tuple(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3)))
    return o+[tuple(pts[-1])]
def area(name,loc,to,size,e,col=(1,1,1),sy=None,vis=False,spread=None):
    d=bpy.data.lights.new(name,'AREA'); d.energy=e; d.color=col; d.size=size
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    if spread: d.spread=spread
    o=bpy.data.objects.new(name,d); S.collection.objects.link(o); o.location=loc; aim(o,to); o.visible_camera=vis; return o
def spot(name,loc,to,e,ang=40,blend=.5,size=.1,col=(1,1,1)):
    d=bpy.data.lights.new(name,'SPOT'); d.energy=e; d.color=col; d.spot_size=math.radians(ang); d.spot_blend=blend; d.shadow_soft_size=size; o=bpy.data.objects.new(name,d); S.collection.objects.link(o); o.location=loc; aim(o,to); return o
def aim(o,to,roll=0): o.rotation_euler=(Vector(to)-Vector(o.location)).to_track_quat('-Z','Y').to_euler(); o.rotation_euler.rotate_axis('Z',roll) if roll else None
def camera(loc=(0,-5,1),to=(0,0,0),lens=50,f=None,focus=None):
    d=bpy.data.cameras.new('c'); d.lens=lens; d.clip_start=.01; o=bpy.data.objects.new('cam',d); S.collection.objects.link(o); S.camera=o; look(o,loc,to,focus,f); return o
def look(o,loc,to,focus=None,f=None,lens=None,roll=0):
    o.location=loc; aim(o,to,roll); d=o.data
    if f: d.dof.use_dof=True; d.dof.aperture_fstop=f
    d.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length
    if lens: d.lens=lens
def sm(u): u=max(0,min(1,u)); return u*u*(3-2*u)
def lerp(a,b,u): return a+(b-a)*u if not hasattr(a,'__len__') else tuple(x+(y-x)*u for x,y in zip(a,b))
def gltf(path):
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); return [o for o in bpy.data.objects if o not in b]
def poly(name,scale=1,loc=(0,0,0),rot=(0,0,0),which=None):
    """a Poly Haven model, joined and centred, longest side = scale"""
    os_=[o for o in gltf(R4+f'ph/{name}/{name}.gltf') if o.type=='MESH']
    if which is not None:
        for i,o in enumerate(sorted(os_,key=lambda o:o.name)):
            if i!=which: bpy.data.objects.remove(o)
        os_=[o for o in bpy.data.objects if o in os_] if False else [o for o in S.objects if o.type=='MESH' and o.name in bpy.data.objects and name[:6] in o.name][-1:]
    for o in S.objects: o.select_set(False)
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix.Identity(4)
    v=[x.co for x in o.data.vertices]; mn=Vector([min(c[i] for c in v) for i in range(3)]); mx=Vector([max(c[i] for c in v) for i in range(3)]); k=scale/max(mx-mn)
    o.data.transform(Matrix.Scale(k,4)@Matrix.Translation(-(mn+mx)/2)); o.location=loc; o.rotation_euler=rot; return o
def car(kind='concept',col=(.35,.008,.012),length=4.4):
    """returns an empty that carries the whole car: wheels on z=0, nose towards -Y"""
    p=KH+('CarConcept/glTF-Binary/CarConcept.glb' if kind=='concept' else 'ToyCar/glTF-Binary/ToyCar.glb'); os_=gltf(p); bpy.context.view_layer.update()
    ms=[o for o in os_ if o.type=='MESH']
    if kind=='toy':
        for o in list(ms):
            if 'fabric' in o.name.lower() or any(m and 'fabric' in m.name.lower() for m in o.data.materials): ms.remove(o); os_.remove(o); bpy.data.objects.remove(o)
    e=bpy.data.objects.new('CAR',None); S.collection.objects.link(e)
    import numpy as np
    def pts(o):
        a=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',a); M=np.array(o.matrix_world); a=a.reshape(-1,3)@M[:3,:3].T+M[:3,3]; return Vector(a.min(0)),Vector(a.max(0))
    P=[p for o in ms for p in pts(o)]; mn=Vector([min(c[i] for c in P) for i in range(3)]); mx=Vector([max(c[i] for c in P) for i in range(3)])
    d=mx-mn; ax=0 if d.x>d.y else 1; k=length/d[ax]; T=Matrix.Scale(k,4)@Matrix.Translation(-Vector(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z)))
    if ax==0: T=Matrix.Rotation(math.pi/2,4,'Z')@T
    for o in os_:
        if o.parent not in os_: o.matrix_world=T@o.matrix_world; o.parent=e
    return e,ms
def dress(ms,col,col2=(.012,.012,.014),rough=.3):
    """our own paint on the concept car, and no third-party marks on tyres or trim"""
    p=paint(col,rough=rough); q=paint(col2,rough=.35); ty=mat('tyre',(.012,.012,.012),.75)
    for o in ms:
        for i,m in enumerate(o.data.materials):
            if not m: continue
            n=m.name
            if n.startswith('Paint 1'): o.data.materials[i]=p
            elif n.startswith('Paint 2'): o.data.materials[i]=q
            elif 'tire' in n.lower() or 'tyre' in n.lower(): o.data.materials[i]=ty
            elif n=='License' or 'khronos' in n.lower() or 'logo' in n.lower(): o.data.materials[i]=ty
    return p
def paint(col,flake=.0,rough=.28,coat=1.0):
    return mat('paint',col,rough,.35,Coat_Weight=coat,Coat_Roughness=.02,Specular_IOR_Level=.6)
def main(film,SH,w=1440,h=810):
    """SH[name]=(seconds, step in 30 fps frames, samples, build(), pose(state,u,t)).
    test NAME:u,u ... [-s]  -> half-size stills;   extra NAME:9-40,60-70 -> every frame in those ranges;   render [NAME ...] -> every step-th frame, skipping the ones already claimed"""
    mode,args=sys.argv[1],sys.argv[2:]; d=OUT+film+'/'; os.makedirs(d,exist_ok=True)
    if mode=='list': print(sum(int(v[0]*30)//v[1]+1 for v in SH.values()),{k:v[0] for k,v in SH.items()}); return
    jobs=[a.split(':') for a in args] if mode in('test','extra') else [(k,None) for k in (args or SH)]
    for k,us in jobs:
        dur,step,spp,build,pose=SH[k]; N=int(round(dur*30)); fr=[q for r in us.split(',') for q in range(int(r.split('-')[0]),int(r.split('-')[1])+1)] if mode=='extra' else [int(round(float(u)*N)) for u in us.split(',')] if us else list(range(0,N+step,step))
        if mode!='test' and all(os.path.exists(f'{d}{k}_{i:04d}.jpg') for i in fr): continue
        sc=reset(w,h,max(5,round(spp*.62)),thr=.08,bounces=4,trans=6); sc.cycles.diffuse_bounces=1; sc.cycles.adaptive_min_samples=6; st=build() or {}; t0=time.time(); n=0
        if mode=="test": sc.render.resolution_percentage=int(os.environ.get("PCT","60"))
        for i in fr:
            p=f'{d}{"test_" if mode=="test" else ""}{k}_{i:04d}.jpg'
            if mode!='test':
                if os.path.exists(p): continue
                try: os.close(os.open(p+'.lock',os.O_CREAT|os.O_EXCL))
                except FileExistsError: continue
            pose(st,min(1,i/N),i/30); sc.render.filepath=p; bpy.ops.render.render(write_still=True); n+=1
            if mode!='test': os.remove(p+'.lock')
            print(f'FR {film} {k} {i}/{N} {(time.time()-t0)/n:.1f}s/f',flush=True)
def raycast(fn,o,d):
    """first hit of a ray on the visible scene"""
    bpy.context.view_layer.update(); r=S.ray_cast(bpy.context.view_layer.depsgraph,Vector(o),Vector(d).normalized()); return r[1],r[2]
# ---------------------------------------------------------------- node shorthand
class N:
    """tiny node-graph helper: n=N(mat); v=n.val(.5); x=n.m('MULTIPLY',a,b)"""
    def __init__(s,m): s.t=m.node_tree; s.n=s.t.nodes; s.l=s.t.links; s.b=bsdf(m) if any(x.type=='BSDF_PRINCIPLED' for x in s.n) else None
    def put(s,v,i):
        if hasattr(v,'is_output'): s.l.new(v,i)
        elif hasattr(v,'__len__'): i.default_value=(*v,1) if len(v)==3 and i.type=='RGBA' else v
        else: i.default_value=v
    def val(s,v=0.): x=s.n.new('ShaderNodeValue'); x.outputs[0].default_value=v; return x.outputs[0]
    def m(s,op,a,b=0.,c=0.,clamp=False):
        x=s.n.new('ShaderNodeMath'); x.operation=op; x.use_clamp=clamp
        for v,i in zip((a,b,c),x.inputs): s.put(v,i)
        return x.outputs[0]
    def ss(s,v,a,b,o0=0.,o1=1.):
        x=s.n.new('ShaderNodeMapRange'); x.interpolation_type='SMOOTHSTEP'
        for q,i in zip((v,a,b,o0,o1),x.inputs): s.put(q,i)
        return x.outputs[0]
    def pos(s): return s.n.new('ShaderNodeNewGeometry').outputs['Position']
    def xyz(s,v): x=s.n.new('ShaderNodeSeparateXYZ'); s.l.new(v,x.inputs[0]); return x.outputs
    def vm(s,op,a,b=(0,0,0),k=None):
        x=s.n.new('ShaderNodeVectorMath'); x.operation=op; s.put(a,x.inputs[0]); s.put(b,x.inputs[1])
        if k is not None: s.put(k,x.inputs['Scale'])
        return x.outputs['Value' if op in('LENGTH','DISTANCE','DOT_PRODUCT') else 'Vector']
    def noise(s,v,scale,detail=2.,color=False): x=s.n.new('ShaderNodeTexNoise'); s.put(v,x.inputs[0]); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; return x.outputs['Color' if color else 0]
    def mix(s,f,a,b):
        x=s.n.new('ShaderNodeMix'); x.data_type='RGBA'; s.put(f,x.inputs[0]); s.put(a,x.inputs[6]); s.put(b,x.inputs[7]); return x.outputs[2]
    def attr(s,name): x=s.n.new('ShaderNodeAttribute'); x.attribute_name=name; return x.outputs['Fac']
    def over(s,f,col=None,rough=None,metal=None,emit=None,es=0.,coat=None):
        """lay a second surface over the material where f=1"""
        def on(sock,v):
            i=s.b.inputs[sock]; old=i.links[0].from_socket if i.links else (tuple(i.default_value) if hasattr(i.default_value,'__len__') else i.default_value)
            if i.type=='RGBA': r=s.mix(f,old[:3] if isinstance(old,tuple) else old,v)
            else: r=s.m('ADD',s.m('MULTIPLY',old,s.m('SUBTRACT',1.,f)),s.m('MULTIPLY',v,f))
            s.l.new(r,i)
        if col: on('Base Color',col)
        if rough is not None: on('Roughness',rough)
        if metal is not None: on('Metallic',metal)
        if coat is not None: on('Coat Weight',coat)
        if emit: s.put(emit,s.b.inputs['Emission Color']); on('Emission Strength',es)
    def bump(s,h,dist=.01,strength=1.): x=s.n.new('ShaderNodeBump'); s.l.new(h,x.inputs['Height']); x.inputs['Distance'].default_value=dist; x.inputs['Strength'].default_value=strength; s.l.new(x.outputs[0],s.b.inputs['Normal']); return x
GOLD=(.95,.58,.17)
def stage(col=(.018,.018,.02),rough=.28,r0=3.,r1=8.,bg=(0,0,0),at=(0,0)):
    """a glossy dark floor that melts into the background"""
    m=mat('stage',col,rough); n=N(m); d=n.vm('LENGTH',n.vm('SUBTRACT',n.pos(),(*at,0))); f=n.ss(d,r0,r1); e=n.n.new('ShaderNodeEmission'); e.inputs[0].default_value=(*bg,1); mx=n.n.new('ShaderNodeMixShader'); n.l.new(f,mx.inputs[0]); n.l.new(n.b.outputs[0],mx.inputs[1]); n.l.new(e.outputs[0],mx.inputs[2]); o=next(x for x in n.n if x.type=='OUTPUT_MATERIAL'); n.l.new(mx.outputs[0],o.inputs[0]); return plane('stage',80,80,m=m)
def setv(sock,v): sock.default_value=v
def lights(k=1.,warm=(1,.84,.64)):
    """the shared car studio: a long softbox overhead, a warm side strip, a cool back light"""
    world((.022,.024,.03),1.); area('top',(0,-.3,3.6),(0,-.3,0),5.2,320*k,(1,.95,.88),sy=.7); area('side',(5,-1.5,1.6),(0,-.5,.6),.5,150*k,warm,sy=4); area('back',(-3.5,4,2),(0,0,.6),3,160*k,(.6,.75,1.),sy=.6)
def paints(ms): return [m for m in {s.material for o in ms for s in o.material_slots if s.material} if m.name.startswith('paint')]
def filmfront(ms,line=(1,1,1),es=3.,axis=1,dull=1.):
    """bare, tired paint on one side of a moving line, film on the other; returns the line's position sockets"""
    F=[]
    for m in paints(ms):
        n=N(m); y=n.xyz(n.pos())[axis]; f=n.val(9.); F.append(f); bare=n.m('MULTIPLY',n.ss(y,n.m('SUBTRACT',f,.004),n.m('ADD',f,.004)),dull); base=tuple(n.b.inputs['Base Color'].default_value)[:3]; n.over(bare,tuple(x*1.4+.03 for x in base),.46,.05,coat=0.); n.over(n.ss(n.m('ABSOLUTE',n.m('SUBTRACT',y,f)),.014,.003),line,.3,0.,emit=line,es=es)
    return F
def clear(name='clear',tint=(1,1,1),k=1.):
    """thin clear plastic: see-through with a real sheen, no refraction noise"""
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    n=N(m); n.n.clear(); t=n.n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(*tint,1); g=n.n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.04; f=n.n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value=.28; mx=n.n.new('ShaderNodeMixShader'); o=n.n.new('ShaderNodeOutputMaterial'); n.l.new(n.m('ADD',n.m('MULTIPLY',f.outputs['Facing'],.42*k),.045*k),mx.inputs[0]); n.l.new(t.outputs[0],mx.inputs[1]); n.l.new(g.outputs[0],mx.inputs[2]); n.l.new(mx.outputs[0],o.inputs[0]); return m
