"""T1 'Hidden': the remote in its bag, the salon under sheets, the cabinet nobody may touch, the car under its cover."""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); import b3d; from b3d import *; import numpy as np
b3d.OUT='/home/user/nine/raw/'; T=R4+'tex/'; SIM='/home/user/nine/sim/'
def tx(n,s=1,**k): return imgmat(n,T+n+'/Diffuse.jpg',box=True,scale=s,rgh=T+n+'/Rough.jpg',nor=T+n+'/nor_gl.jpg',**k)
def cloth(name,m,loc=(0,0,0),rot=0,thick=.004):
    Z=np.load(SIM+name+'.npz'); P=Z['P']; nx,ny=int(Z['nx']),int(Z['ny']); f=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
    me=bpy.data.meshes.new(name); me.from_pydata(P[0].tolist(),[],f); u=me.uv_layers.new(); w=np.array([[i/(nx-1)*3,j/(ny-1)*3] for j in range(ny) for i in range(nx)],np.float32); ix=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',ix); u.data.foreach_set('uv',w[ix].ravel()); me.shade_smooth(); o=obj(name,me,m,loc,(0,0,rot))
    s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=1; k=o.modifiers.new('k','SOLIDIFY'); k.thickness=thick; return o,P
def frame(o,P,f):
    f=max(0,min(len(P)-1,f)); i=int(f); q=f-i; p=P[i]*(1-q)+P[min(i+1,len(P)-1)]*q; o.data.vertices.foreach_set('co',p.ravel().astype(np.float32)); o.data.update()
def sheetmat(col=(.78,.75,.68)):
    m=mat('sheet',col,.92); n=N(m); p=n.pos(); g=n.noise(p,3.,3); n.l.new(n.mix(n.ss(g,.35,.7),col,tuple(c*.86 for c in col)),n.b.inputs['Base Color']); n.bump(n.m('ADD',n.noise(p,420.,2),n.m('MULTIPLY',n.noise(p,14.,4),1.6)),.006,.5); return m
# ------------------------------------------------------------ remote
def remote():
    wood=tx('dark_wood',1.6); plane('table',3,3,m=wood); st={}
    body=mat('body',(.022,.022,.025),.42); R=bpy.data.objects.new('R',None); b3d.S.collection.objects.link(R); b=box('rem',(.052,.205,.018),(0,0,.0115),body,.007,seg=5); b.parent=R
    cols={(0,0):(.6,.03,.03)}; keym=mat('key',(.10,.10,.11),.6); wt=mat('num',(.55,.55,.55),.6)
    for r in range(11):
        for c in range(3):
            if r in(4,5) and c!=1: continue
            m=mat('k',cols[(r,c)],.5) if (r,c) in cols else keym; q=cyl('k',.0052 if r not in(4,5) else .008,.004,((c-1)*.0145,.088-r*.0165,.0218),m,24,bev=.001); q.parent=R
            if 5<r<9: q=box('t',(.0035,.0009,.0004),((c-1)*.0145,.088-r*.0165,.0240),wt); q.parent=R
    bpy.ops.mesh.primitive_torus_add(major_radius=.0135,minor_radius=.0028,location=(0,.0135,.0215)); q=last('ring',keym,True); q.parent=R
    # the bag: a loose, wrinkled skin with a knot at the end
    bm=clear('bag',(.93,.94,.96),1.9); n=N(bm); bp_=n.n.new('ShaderNodeBump'); tc=n.pos(); wv=n.vm('ADD',n.vm('MULTIPLY',tc,(1,.55,1)),n.vm('SCALE',n.noise(tc,30.,2,color=True),k=.012)); vo=n.n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=62.; n.l.new(wv,vo.inputs['Vector']); v2=n.n.new('ShaderNodeTexVoronoi'); v2.inputs['Scale'].default_value=150.; n.l.new(wv,v2.inputs['Vector']); hgt=n.m('ADD',vo.outputs[0],n.m('MULTIPLY',v2.outputs[0],.35)); n.l.new(hgt,bp_.inputs['Height']); bp_.inputs['Distance'].default_value=.0042; bp_.inputs['Strength'].default_value=1.
    for x in n.n:
        if x.type in('BSDF_GLOSSY','LAYER_WEIGHT'): n.l.new(bp_.outputs[0],x.inputs['Normal'])
        if x.type=='BSDF_GLOSSY': x.inputs['Roughness'].default_value=.13
    bpy.ops.mesh.primitive_uv_sphere_add(segments=140,ring_count=90,radius=1); g=last('bag',bm,True); r=random.Random(2)
    import mathutils
    for v in g.data.vertices:
        c=v.co; sx=math.copysign(abs(c.x)**.42,c.x)*.034; sy=math.copysign(abs(c.y)**.42,c.y)*.121; sz=math.copysign(abs(c.z)**.55,c.z)*.0145; e=max(0,(sy-.098)/.023); sx*=1-.80*e; nz=mathutils.noise.noise(Vector((sx*48,sy*30,sz*60))); k=1+.09*nz; v.co=(sx*k,sy+.035*e*e,sz*(1+.22*nz)+.0165)
    g.parent=R; kn=cyl('band',.0085,.004,(0,.126,.0165),mat('rub',(.55,.10,.06),.5),24,(math.pi/2,0,0)); kn.parent=R
    bpy.ops.mesh.primitive_cone_add(vertices=60,radius1=.021,radius2=.004,depth=.04,location=(0,.150,.0175),rotation=(math.pi/2,0,0)); t=last('tail',bm,True); t.scale=(1,.45,1); t.parent=R
    R.rotation_euler=(0,0,.42); st['bag']=[g,kn,t]; st['R']=R
    world((.03,.035,.05),1.); area('win',(-.6,.5,.45),(0,0,0),.5,5.2,(1,.90,.74),sy=.25); area('str',(.35,.25,.5),(0,0,0),.04,1.2,(1,1,1),sy=.5); area('f',(.2,-.5,.3),(0,0,0),.4,.6,(.6,.75,1)); st['cam']=camera((0,-.3,.3),(0,0,0),60,f=7.); return st
def premote(st,u,t):
    look(st['cam'],(.03-.05*u,-.27+.03*u,.34-.02*u),(-.012,.02,.0),focus=(0,-.02,.02),lens=54)
# ------------------------------------------------------------ salon
def rugmat():                                             # the rug drawn by rugmap.py, laid on the floor by position, with a pile that catches light
    m=mat('rug',(1,1,1),.95); q=N(m); g=q.n.new('ShaderNodeNewGeometry'); mp=q.n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/3.6,1/2.5,1); mp.inputs['Location'].default_value=(.5-.1/3.6,.5+.7/2.5,0); q.l.new(g.outputs['Position'],mp.inputs[0])
    t=q.n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(b3d.RAW+'rug.png' if hasattr(b3d,'RAW') and os.path.exists(b3d.RAW+'rug.png') else '/home/user/nine/raw/rug.png',check_existing=True); t.extension='EXTEND'; q.l.new(mp.outputs[0],t.inputs[0]); q.l.new(q.mix(.38,t.outputs[0],(0,0,0)),q.b.inputs['Base Color']); q.bump(q.noise(q.pos(),420.,2),.004,.5); return m
def lower(build):                                         # only the floor: the rest of the frame is already rendered
    def b(): st=build(); r=b3d.S.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=0,1,0,.33; return st
    return b
def salon(cov):
    def b():
        st={}; wall=tx('painted_plaster_wall',.45); plane('fl',8,8,m=tx('herringbone_parquet',.6)); w=plane('w',9,5,(0,1.35,2.5),(math.pi/2,0,0),wall); plane('wl',6,5,(-2.6,0,2.5),(math.pi/2,0,math.pi/2),wall)
        box('sk',(9,.03,.13),(0,1.33,.065),mat('skirt',(.35,.24,.14),.5),.006); rug=rugmat(); box('rug',(3.6,2.5,.012),(.1,-.7,.008),rug,.004); g2=mat('rugb',(.45,.33,.16),.95)
        sh=sheetmat(); gold=mat('gilt',(.62,.40,.13),.33,.85)
        def seat(n,kind,sc,loc,rot):
            if cov: cloth(kind,sh,loc,rot)
            else:
                o=poly(n,sc); bpy.context.view_layer.update(); o.location=(loc[0],loc[1],loc[2]+o.dimensions.z/2); o.rotation_euler=(0,0,rot)
                for m in o.data.materials:                 # a proper gilt salon: dark wood goes gold, pale cloth goes wine red
                    q=N(m); i=q.b.inputs['Base Color']; old=i.links[0].from_socket; lum=q.n.new('ShaderNodeRGBToBW'); q.l.new(old,lum.inputs[0]); k=q.ss(lum.outputs[0],.16,.30); f=q.n.new('ShaderNodeTexImage'); f.image=bpy.data.images.load(T+'floral_jacquard/Diffuse.jpg',check_existing=True); tc=q.n.new('ShaderNodeTexCoord'); mp=q.n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(2.2,)*3; q.l.new(tc.outputs['Object'],mp.inputs[0]); q.l.new(mp.outputs[0],f.inputs[0]); f.projection='BOX'; bw=q.n.new('ShaderNodeRGBToBW'); q.l.new(f.outputs[0],bw.inputs[0]); red=q.mix(q.ss(bw.outputs[0],.15,.5),(.16,.012,.022),(.36,.09,.05)); q.l.new(q.mix(k,(.60,.37,.11),red),i); 
                    for a,v0,v1 in(('Metallic',.8,0.),('Roughness',.34,.75)):
                        q.l.new(q.m('ADD',q.m('MULTIPLY',k,v1),q.m('MULTIPLY',q.m('SUBTRACT',1.,k),v0)),q.b.inputs[a])
        seat('Sofa_01','sofa',1.57*1.25,(0,.72,0),0); seat('ArmChair_01','chair',1.07*1.08,(-1.42,-.32,0),1.15); seat('ArmChair_01','chair',1.07*1.08,(1.45,-.30,0),-1.2)
        o=poly('fancy_picture_frame_01',1.05,(0,1.31,2.02)); c=poly('Chandelier_02',.95,(0,-.1,2.55)); 
        tb=poly('ClassicConsole_01',1.0,(0,-.45,.29)); v=poly('ceramic_vase_01',.30,(0,-.45,.74))
        for x in range(16): cyl('cu',.07,4.4,(-2.5,-1.6+x*.115,2.2),mat('cur',(.36,.10,.06),.9),16)
        world((.030,.036,.055),1.); st['sun']=area('win',(-2.0,-3.2,2.9),(.3,.4,.6),1.0,88,(1,.74,.44),sy=2.0,spread=1.2); st['f']=area('f',(2.4,-3,2.4),(0,0,.8),2.2,15,(.55,.70,1)); lp=bpy.data.lights.new('ch','POINT'); lp.energy=0 if cov else 65; lp.color=(1,.72,.42); lp.shadow_soft_size=.25; q=bpy.data.objects.new('ch',lp); b3d.S.collection.objects.link(q); q.location=(0,-.1,2.35); st['cam']=camera((0,-4.6,1.45),(0,.3,1.12),36); return st
    return b
def psalon(st,u,t): look(st['cam'],(-.18+.36*u,-4.75+.35*u,1.45),(0,.4,1.22),lens=41)
# ------------------------------------------------------------ the cabinet
def nish():
    st={}; plane('fl',8,8,m=tx('herringbone_parquet',.6)); plane('w',9,5,(0,.36,2.5),(math.pi/2,0,0),tx('painted_plaster_wall',.45)); c=poly('vintage_cabinet_01',2.24,(0,0,1.12)); 
    bpy.context.view_layer.update(); zc=b3d.raycast(c,(.05,-.16,1.36),(0,0,-1))[0].z; print('counter',zc); st['zc']=zc
    def put(n,sc,x,y,rz=0,up=False):
        o=poly(n,sc); o.rotation_euler=(-.22 if up else 0,0,rz); bpy.context.view_layer.update(); lo=min((o.matrix_world@Vector(q)).z for q in o.bound_box); o.location=(x,y,zc-lo+.0012); return o
    m=bpy.data.materials.new('doily'); m.use_nodes=True; b=bsdf(m); b.inputs['Roughness'].default_value=.95; i=m.node_tree.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load('/home/user/nine/ev/doily.png'); m.node_tree.links.new(i.outputs[0],b.inputs['Base Color']); m.node_tree.links.new(i.outputs[1],b.inputs['Alpha'])
    for x,w in((-.30,.30),(.0,.30),(.30,.30)): plane('d',w,w*.86,(x,-.155,zc+.0008),(0,0,.1),m)
    put('tea_set_01',.62,-.02,-.165); put('brass_goblets',.23,-.34,-.03); put('brass_goblets',.23,.35,-.03,2.); put('ceramic_vase_01',.19,.17,-.02); put('ceramic_vase_01',.19,-.17,-.02); put('carved_wooden_plate',.24,0,-.005,0,True)
    world((.05,.055,.07),1.); area('win',(-2.2,-2.4,2.2),(0,0,1.2),1.,120,(1,.80,.55),sy=1.8); area('f',(1.8,-2.6,1.6),(0,0,1.2),1.4,26,(.62,.75,1)); area('in',(0,-.16,1.50),(0,-.1,1.),.9,5,(1,.72,.40),sy=.10); st['cam']=camera((0,-3,1.3),(0,0,1.25),60,f=2.8); return st
def pnish(st,u,t): look(st['cam'],(.09-.18*u,-2.45+.35*u,1.22),(0,0,1.12),focus=(-.05,-.15,.98),lens=66)
# ------------------------------------------------------------ the car and its cover
def garage():
    st={}; fl=tx('dirty_concrete',.30); n=N(fl); r=n.b.inputs['Roughness'].links[0].from_socket; n.l.new(n.m('MULTIPLY',r,.55),n.b.inputs['Roughness']); plane('fl',30,30,m=fl); plane('w',16,6,(0,3.6,3),(math.pi/2,0,0),tx('beige_wall_001',.35)); plane('wr',16,6,(3.4,0,3),(math.pi/2,0,-math.pi/2),tx('beige_wall_001',.35))
    e,ms=car('concept',length=4.4); dress(ms,(.008,.075,.05),rough=.22); cm=mat('cover',(.40,.41,.43),.62,Sheen_Weight=.25); n=N(cm); n.bump(n.m('ADD',n.noise(n.pos(),500.,2),n.m('MULTIPLY',n.noise(n.pos(),9.,4),2.)),.006,.45); st['o'],st['P']=cloth('car',cm); 
    world((.020,.026,.042),1.); st['bulb']=spot('bulb',(-.4,-1.2,3.3),(-.1,-.7,0),260,120,.8,.10,(1,.70,.40)); st['bulb']=st['bulb'].data
    st['L']=[(area('top',(0,-.4,3.4),(0,-.4,0),4.6,1,(1,.95,.87),sy=.7).data,330),(area('side',(-4.2,-2.2,1.7),(0,-.6,.6),.5,1,(1,.82,.60),sy=3.6).data,170),(area('back',(2.8,2.6,2.0),(0,0,.7),2.4,1,(.62,.77,1),sy=.6).data,120)]; st['cam']=camera((-2.8,-5.2,1.3),(0,-.6,.7),40); return st
def pcover(st,u,t):
    frame(st['o'],st['P'],0); [setattr(l,'energy',0.) for l,_ in st['L']]; look(st['cam'],(-2.55+.12*u,-6.3+.3*u,1.35),(-.05,-.15,.78),lens=50)
def ppull(st,u,t):
    """0.6 s of stillness, the pull, and the light coming up on what was under there"""
    f=(t-.5)*30; P=st['P']; frame(st['o'],P,max(0,f)); st['o'].hide_render=f>len(P)+4; k=sm((t-.75)/1.6); [setattr(l,'energy',e*k) for l,e in st['L']]; st['bulb'].energy=260*(1-.8*k); q=sm(t/6.); look(st['cam'],(-2.43+.25*q,-6.0+.55*q,1.35-.22*q),(-.05,-.15-.15*q,.78-.10*q),lens=50)
SH={'pull':(6.,10,26,garage,ppull),'cover':(4.6,23,26,garage,pcover),'salon0':(6.2,31,30,salon(1),psalon),'remote':(3.6,18,30,remote,premote),'nish':(3.8,19,30,nish,pnish),'salon1':(3.,22,30,salon(0),psalon),'floor0':(6.2,31,30,lower(salon(1)),psalon),'floor1':(3.,22,30,lower(salon(0)),psalon)}
if __name__=='__main__': main('covered',SH,810,1440)
