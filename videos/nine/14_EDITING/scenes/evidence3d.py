"""S3 'The people you love', shot like a forensic file: a glass of tea, a suitcase and a child's bike as exhibits beside photographed cars. Flash photography, so each exhibit is a still."""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from covered3d import *; import b3d, json; BOX=json.load(open('/home/user/nine/cars/box.json'))
EV='/home/user/nine/ev/'
def seethrough(m,col):
    """light may pass: without this every glass throws an ink-black shadow"""
    t=m.node_tree; o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); s=o.inputs[0].links[0].from_socket; lp=t.nodes.new('ShaderNodeLightPath'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(*col,1); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Shadow Ray'],mx.inputs[0]); t.links.new(s,mx.inputs[1]); t.links.new(tr.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
def decal(name,png,w,h,loc,rot,rough=.35,emit=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=bsdf(m); b.inputs['Roughness'].default_value=rough; i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(EV+png); i.interpolation='Cubic'; i.extension='CLIP'; t.links.new(i.outputs[0],b.inputs['Base Color']); t.links.new(i.outputs[1],b.inputs['Alpha']); return plane(name,w,h,loc,rot,m)
def tent(k,loc,rz,h=.125,dk=1.):
    w=h*.84; r=bpy.data.objects.new('tent',None); b3d.S.collection.objects.link(r); m=mat('tentside',(.50,.018,.022),.35); th=.30
    for s in(1,-1):
        f=imgmat('n%d%d'%(k,s),EV+'n%d.png'%k,.9); bsdf(f).inputs['Specular IOR Level'].default_value=.05
        if dk<1: q=N(f); i=q.b.inputs['Base Color']; q.l.new(q.vm('SCALE',i.links[0].from_socket,k=dk),i)
        p=plane('tn',w,h,(0,-s*math.sin(th)*h/2,math.cos(th)*h/2),(math.pi/2-s*th if s>0 else math.pi/2+th,0,0 if s>0 else math.pi),f); p.parent=r; q=p.modifiers.new('s','SOLIDIFY'); q.thickness=.0016
    r.location=loc; r.rotation_euler=(0,0,rz); return r
def tube(a,b,r,m,seg=20):
    a,b=Vector(a),Vector(b); d=b-a; o=cyl('tube',r,d.length,((a+b)/2),m,seg); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); return o
# ------------------------------------------------------------ tea on a white bonnet; frame 2 is the bare plane for the difference
def tea():
    st={}; c=b3d.S.cycles; c.max_bounces=16; c.transmission_bounces=16; c.glossy_bounces=6; c.diffuse_bounces=2; w=mat('white',(.66,.665,.70),.30,Coat_Weight=1.,Coat_Roughness=.03); plane('hood',6,6,m=w); st['ring']=decal('ring','m_tea.png',.115,.115,(0,0,.0004),(0,0,.5),.12); G=[]
    gl=bpy.data.materials.new('glass'); gl.use_nodes=True; b=bsdf(gl); b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.0; b.inputs['IOR'].default_value=1.47
    H=.092; zt=.076; r=lambda z:.0262+(.0338-.0262)*(z-.0125)/(H-.0135)
    G.append(lathe('glass',[(0,0),(.0255,0),(.0275,.0015),(.0283,.006),(.0355,H-.001),(.0348,H),(.0338,H-.001),(r(zt),zt)],gl,160))          # glass touching air
    def liquid(name,ior,col):
        m=bpy.data.materials.new(name); m.use_nodes=True; b=bsdf(m); b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.0; b.inputs['IOR'].default_value=ior; b.inputs['Base Color'].default_value=(*col,1); seethrough(m,(.93,.55,.22)); return m
    G.append(lathe('wall',[(0,.0103),(.0198,.0108),(.0235,.0113),(r(.0127),.0127),(r(zt),zt)],liquid('teaw',1.33/1.47,(.80,.235,.045)),160))    # glass touching tea: one surface, true ratio of the two
    G.append(lathe('top',[(r(zt),zt),(r(zt)-.0004,zt-.0002),(r(zt)-.0016,zt-.0006),(0,zt-.0006)],liquid('teat',1.33,(.98,.86,.66)),160)); seethrough(gl,(.93,.95,.95))
    lm=mat('leaf',(.030,.010,.004),.8); R=random.Random(4)
    for _ in range(170): a,q=R.uniform(0,6.28),.0235*R.random()**.5; o=box('l',(R.uniform(.0008,.0024),R.uniform(.0006,.0013),.0005),(q*math.cos(a),q*math.sin(a),.0131+R.random()**2*.0035),lm,0,(R.uniform(-.5,.5),R.uniform(-.5,.5),a)); G.append(o)
    bm=mat('bub',(.55,.30,.12),.2,Transmission_Weight=.7)
    for _ in range(16): a=R.uniform(2.4,3.9); q=r(zt)-.0024-R.random()**2*.004; bpy.ops.mesh.primitive_uv_sphere_add(segments=14,ring_count=8,radius=R.uniform(.0006,.0015),location=(q*math.cos(a),q*math.sin(a),zt+.0002)); G.append(last('b',bm,True))
    T_=tent(1,(-.082,.055,0),.32,.066); st['tent']=[T_,*T_.children]; st['G']=G; st['scale']=decal('sc','scale.png',.095,.095,(.030,-.012,.0008),(0,0,-.10),.5)
    world(s=.55,hdr='studio_small_08',rot=2.2,vis=False); area('strip',(-.5,1.6,1.7),(0,0,0),.12,14,(1,.98,.95),sy=1.8,vis=True); bk=area('back',(.0,.85,.30),(0,0,.05),.5,3.0,(1,.93,.82)); bk.visible_glossy=False; em=mat('em',(0,0,0),1.,Emission_Color=(.62,.64,.70,1),Emission_Strength=.75); q=plane('bd',9,5,(0,2.9,2.2),(math.pi/2,0,0),em); q.visible_camera=False; q.visible_glossy=False; q.visible_diffuse=False; st['fl']=spot('flash',(.35,-1.2,.95),(0,0,.03),55,34,.7,.02,(1,.98,.95))
    e=math.radians(24); st['cam']=camera((0,-1.65*math.cos(e),1.65*math.sin(e)),(0,0,.035),120,f=9.,focus=(0,0,.05)); return st
def ptea(st,u,t):
    i=int(round(t*30))
    for o in st['G']: o.hide_render=i!=0
    st['ring'].hide_render=i==2; st['scale'].hide_render=i!=1
    for o in st['tent']: o.hide_render=i==2
# ------------------------------------------------------------ side-on: a photographed car standing in the garage as a lit, shadow-catching card
def bay(png,L,mir=False):
    p='/home/user/nine/cars/'+png+'.png'; hh,ww,x0,x1,_,_=BOX[png]; k=L/(x1-x0); g=GROUND[png]
    m=bpy.data.materials.new('photo'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); N_=t.nodes.new; o=N_('ShaderNodeOutputMaterial'); d=N_('ShaderNodeBsdfDiffuse'); e=N_('ShaderNodeEmission'); ad=N_('ShaderNodeAddShader'); tr=N_('ShaderNodeBsdfTransparent'); mx=N_('ShaderNodeMixShader'); i=N_('ShaderNodeTexImage'); i.image=bpy.data.images.load(p); i.interpolation='Cubic'; l=t.links.new
    l(i.outputs[0],d.inputs[0]); l(i.outputs[0],e.inputs[0]); e.inputs[1].default_value=.16; l(d.outputs[0],ad.inputs[0]); l(e.outputs[0],ad.inputs[1]); l(i.outputs[1],mx.inputs[0]); l(tr.outputs[0],mx.inputs[1]); l(ad.outputs[0],mx.inputs[2]); l(mx.outputs[0],o.inputs[0])
    X=lambda px:(px-x0)*k; Z=lambda py:(g-py)*k; c=plane('car',ww*k,hh*k,(X(ww/2),0,Z(hh/2)),(math.pi/2,0,0),m)
    gm=mat('gh',(.02,.02,.02),.9); b=box('ghost',(L*.97,1.7,1.0),(L/2,.95,.78),gm,.2); b.visible_camera=False; b.visible_glossy=False
    fl=tx('dirty_concrete',.55); n=N(fl); q=n.b.inputs['Roughness'].links[0].from_socket; n.l.new(n.m('MULTIPLY',q,.62),n.b.inputs['Roughness']); plane('fl',16,16,(L/2,0,0),m=fl); plane('w',16,6,(L/2,3.0,3),(math.pi/2,0,0),tx('beige_wall_001',.35))
    return X,Z
GROUND={'sk-036':905,'sk-135':958}
def rig(cx,cz,fw,D=4.4,fl=(.5,1.5),lens=None):
    world((.045,.055,.085),1.); area('tl',(cx-2.4,-1.5,3.4),(cx,0,.6),1.6,42,(1,.80,.55),sy=.3); spot('flash',(cx+fl[0],-D+.1,fl[1]),(cx,0,cz-.2),330,48,.55,.035,(1,.985,.96)); c=camera((cx,-D,1.1),(cx,0,1.1),36*D/(fw*16/9)); c.data.shift_y=(cz-1.1)/(fw*16/9); return c
def case():
    st={}; X,Z=bay('sk-036',5.39); x=X(585); st['x']=x; o=poly('vintage_suitcase',1.36); import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>0],context='VERTS'); cx=(min(v.co.x for v in bm.verts)+max(v.co.x for v in bm.verts))/2; bmesh.ops.translate(bm,verts=bm.verts[:],vec=(-cx,0,0)); bm.to_mesh(o.data); bm.free(); bpy.context.view_layer.update(); print('case',tuple(o.dimensions)); d=o.dimensions; o.data.transform(Matrix.Rotation(math.pi/2,4,'Y')); th=-.17; H2,D2=d.x/2,d.y/2; o.rotation_euler=(th,0,.0); o.location=(x-.04,-.012-H2*math.sin(-th)-D2*math.cos(th),H2*math.cos(th)+D2*math.sin(-th)); st['o']=o
    j=poly('plastic_jerrycan',.36,(x+.40,-.36,.18),(0,0,.30)); st['j']=j; q=N(j.data.materials[0]); i=q.b.inputs['Base Color']; w_=q.n.new('ShaderNodeRGBToBW'); q.l.new(i.links[0].from_socket,w_.inputs[0]); q.l.new(q.mix(q.ss(w_.outputs[0],.0,.16),(.42,.47,.50),(.74,.80,.82)),i)
    lb=decal('lb','zam.png',.135,.085,(x+.40+.0,-.36,.135),(math.pi/2,0,.30),.7); lb.location=(x+.40+math.sin(.30)*(j.dimensions.y/2+.016),-.36-math.cos(.30)*(j.dimensions.y/2+.016),.135); st['lb']=lb
    st['m']=decal('scr','m_case.png',.46,.276,(x+.02,-.006,.665),(math.pi/2,0,0),.5); st['s']=decal('sc','scale.png',.17,.17,(x+.10,-.010,.445),(math.pi/2,0,0),.5); st['t']=tent(2,(x-.50,-.62,0),.22,.17,.36); st['cam']=rig(x+.02,.62,1.62); st['cx']=x; return st
def side(st,u,t):
    i=int(round(t*30)); c=st['cam']; x=st['cx']
    for o in st.get('hide',[])+[q for q in(st.get('o'),st.get('j'),st.get('lb')) if q]: o.hide_render=i==1
    st['s'].hide_render=i==0
    if i==1: fw=.62; c.location=(x+st.get('dx',.0),-4.4,1.1); c.data.lens=36*4.4/(fw*16/9); c.data.shift_y=(st.get('zz',.665)-.03-1.1)/(fw*16/9)
def bike():
    st={}; X,Z=bay('sk-135',4.50); x=X(700); A=set(b3d.S.objects)
    fr=paint((.62,.012,.014),.0,.25); ch=mat('ch',(.80,.80,.82),.16,1.); rb=mat('rub',(.018,.018,.019),.75); wh=mat('wh',(.80,.80,.78),.5); bl=mat('bl',(.03,.03,.034),.4); ye=mat('ye',(.80,.50,.02),.4)
    def wheel(cx,par=None):
        q=[]; bpy.ops.mesh.primitive_torus_add(major_segments=96,minor_segments=20,major_radius=.178,minor_radius=.0235,location=(cx,0,.2),rotation=(math.pi/2,0,0)); q.append(last('tyre',rb,True)); bpy.ops.mesh.primitive_torus_add(major_segments=96,minor_segments=10,major_radius=.156,minor_radius=.0085,location=(cx,0,.2),rotation=(math.pi/2,0,0)); r=last('rim',wh,True); r.scale=(1,1,1.6); q.append(r); q.append(cyl('hub',.017,.075,(cx,0,.2),ch,24,(math.pi/2,0,0)))
        for i in range(20):
            a=2*math.pi*i/20; s=1 if i%2 else -1; q.append(tube((cx+.015*math.cos(a+s*.9),s*.022,.2+.015*math.sin(a+s*.9)),(cx+.154*math.cos(a),0,.2+.154*math.sin(a)),.0011,ch,6))
        return q
    BB=(-.03,0,.235); ST=(-.155,0,.475); HT=(.205,0,.545); HB=(.245,0,.415); RH=(-.37,0,.2); FH=(.355,0,.2)
    wheel(-.37); tube(ST,HT,.0145,fr); tube(BB,(HB[0]-.01,0,HB[2]+.02),.0165,fr); tube(BB,ST,.0145,fr); tube(ST,(-.175,0,.545),.0115,ch)
    for s in(1,-1): tube((BB[0],s*.022,BB[2]),(RH[0],s*.052,RH[2]),.0085,fr); tube((ST[0],s*.016,ST[2]-.02),(RH[0],s*.052,RH[2]),.0075,fr); tube((BB[0],s*.03,BB[2]),(BB[0]+s*.085,s*.045,BB[2]-s*.055),.0065,bl); box('ped',(.075,.05,.018),(BB[0]+s*.085,s*.085,BB[2]-s*.055),bl,.004)
    cg=box('guard',(.36,.012,.062),(-.20,-.036,.222),wh,.028); cg.rotation_euler=(0,.09,0); cyl('ring',.062,.004,(BB[0],-.03,BB[2]),wh,48,(math.pi/2,0,0))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1,location=(-.175,0,.565)); s=last('sad',bl,True); s.scale=(.125,.062,.026)
    for v in s.data.vertices: v.co.y*=1-.58*max(0,v.co.x)**1.2
    fender=mat('fen',(.80,.80,.78),.35)
    A2=set(b3d.S.objects); wheel(.355); tube(HB,HT,.0185,fr); tube(HT,(HT[0]-.022,0,HT[2]+.07),.011,ch)
    for s in(1,-1): tube((HB[0]+.012,s*.040,HB[2]-.03),(FH[0],s*.045,FH[2]),.0095,fr); tube((HB[0]+.004,0,HB[2]-.012),(HB[0]+.012,s*.042,HB[2]-.034),.010,fr)
    c=(HT[0]-.022,0,HT[2]+.065)
    for s in(1,-1):
        tube(c,(c[0]+.012,s*.09,c[2]+.01),.0105,ch); tube((c[0]+.012,s*.09,c[2]+.01),(c[0]-.005,s*.145,c[2]+.115),.0105,ch); tube((c[0]-.005,s*.145,c[2]+.115),(c[0]-.045,s*.27,c[2]+.125),.0105,ch); tube((c[0]-.025,s*.205,c[2]+.12),(c[0]-.046,s*.275,c[2]+.1254),.0165,rb); 
        R=random.Random(3+s)
        for _ in range(9): e=(c[0]-.046,s*.277,c[2]+.125); tube(e,(e[0]+R.uniform(-.05,.05),e[1]+s*R.uniform(.0,.012),e[2]-R.uniform(.09,.16)),.0016,ye if R.random()<.5 else fr,6)
    box('plate',(.012,.12,.085),(HT[0]+.030,0,HT[2]+.05),ye,.02); bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.021,location=(c[0]-.002,-.115,c[2]+.075)); last('bell',ch,True)
    F=set(b3d.S.objects)-A2; sp=bpy.data.objects.new('steer',None); b3d.S.collection.objects.link(sp); sp.location=(.235,0,0); bpy.context.view_layer.update()
    for o in F: o.parent=sp; o.matrix_parent_inverse=sp.matrix_world.inverted()
    sp.rotation_euler=(0,0,-.30); root=bpy.data.objects.new('root',None); b3d.S.collection.objects.link(root)
    for o in (A2-A)|{sp}: o.parent=root
    th=-.165; root.rotation_euler=(th,0,.05); root.location=(x-.02,-.415,.0); st['hide']=[o for o in b3d.S.objects if o not in A and o.type=='MESH']
    st['m']=decal('scr','m_bike.png',.40,.24,(x+.21,-.006,.735),(math.pi/2,0,0),.5); st['s']=decal('sc','scale.png',.15,.15,(x+.0,-.010,.655),(math.pi/2,0,0),.5); st['t']=tent(3,(x+.60,-.66,0),-.25,.17,.36); st['cx']=x+.05; st['dx']=.12; st['zz']=.735; st['cam']=rig(x+.05,.62,1.62,fl=(-.55,1.45)); return st
SH={'tea':(.0667,1,64,tea,ptea),'case':(.0334,1,60,case,side),'bike':(.0334,1,60,bike,side)}
# the same photographs with nothing wrong in them, for the end of the film
def clean(b):
    def f(): st=b(); st['m'].hide_render=True; return st
    return f
aft=lambda st,u,t: side(st,1.,1/30)
SH.update(caseC=(.0334,1,60,clean(case),aft),bikeC=(.0334,1,60,clean(bike),aft))
if __name__=='__main__': main('evidence',SH,1080,1920)
