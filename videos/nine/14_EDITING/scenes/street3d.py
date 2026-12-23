"""S1 'He asks about the car': one locked street frame, six moments over the years.  street3d.py test|render|list ..."""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); import b3d; from b3d import *
b3d.OUT='/home/user/nine/raw/'; T=R4+'tex/'
def tx(n,s=1,**k): return imgmat(n,T+n+'/Diffuse.jpg',box=True,scale=s,rgh=T+n+'/Rough.jpg',nor=T+n+'/nor_gl.jpg',**k)
def shutter(x,z,w,h,m,y=-.04,op=0.):
    """a wooden 'sheesh': frame plus slats; op opens it outwards"""
    P=bpy.data.objects.new('sh',None); b3d.S.collection.objects.link(P); P.location=(x,y,z)
    for sx in(-1,1): o=box('f',(.06,.05,h),(sx*(w/2-.03),0,0),m,.006); o.parent=P
    for sz in(-1,0,1): o=box('f',(w-.1,.05,.07),(0,0,sz*(h/2-.035)),m,.006); o.parent=P
    n=int(h/.062)
    for i in range(n): o=box('s',(w-.12,.012,.062),(0,0,-h/2+.05+i*(h-.1)/n),m,rot=(.75,0,0)); o.parent=P
    return P
def build():
    S=b3d.S; W=lambda *a:None; st={}
    wall=mat('wall',(.72,.60,.42),.85); n=N(wall); g=n.noise(n.pos(),.9,6); h=n.noise(n.pos(),6.,4); z=n.xyz(n.pos())[2]
    age=n.val(0.); wash=n.mix(n.ss(g,.42,.62),(.74,.61,.43),(.62,.50,.35)); wash=n.mix(n.m('MULTIPLY',n.ss(n.noise(n.vm('MULTIPLY',n.pos(),(5,5,.35)),1.6,3),.52,.70),.45),wash,(.36,.28,.20)); wash=n.mix(n.m('MULTIPLY',age,.55),wash,(.66,.60,.50)); n.l.new(wash,n.b.inputs['Base Color']); n.bump(n.m('ADD',n.m('MULTIPLY',h,.5),n.noise(n.pos(),55.,3)),.012,.5)
    st['age']=age
    marble=tx('marble_01',.5); conc=tx('dirty_concrete',.45); road=tx('asphalt_04',.35); pav=tx('concrete_pavement',.5); iron=mat('iron',(.02,.022,.025),.45,.6); green=mat('green',(.045,.13,.085),.5); bump(green,60,.15,.002); wood=mat('inside',(.05,.035,.025),.8); white=mat('white',(.75,.74,.70),.6)
    # wall with real openings: strips between the holes
    def wl(x0,x1,z0,z1): box('wall',(x1-x0,.35,z1-z0),((x0+x1)/2,.175,(z0+z1)/2),wall)
    wl(-7,-2.15,0,12); wl(-1.0,7,0,2.55); wl(-2.15,-1.0,2.45,3.75); wl(-1.0,7,2.55,3.75)
    for k,zz in enumerate((3.75,6.85)):
        wl(-2.15,-1.35,zz,zz+3.1); wl(-.15,1.35,zz,zz+3.1); wl(2.45,7,zz,zz+3.1); wl(-1.35,-.15,zz+2.35,zz+3.1); wl(1.35,2.45,zz,zz+.95); wl(1.35,2.45,zz+2.35,zz+3.1)
    box('dado',(1.15*2,.05,1.05),(-5.2,-.03,.68),marble); box('dado2',(8,.05,1.05),(3.05,-.03,.68),marble,.01); box('dado3',(4.85,.05,1.05),(-4.6,-.03,.68),marble,.01)
    box('back',(12,.05,12),(0,1.5,6),wood); box('band',(14,.42,.16),(0,.12,3.58),white,.02); box('band2',(14,.42,.12),(0,.12,6.75),white,.02)
    # entrance: steel door with glass and scrolls
    fr=box('frame',(1.25,.14,.09),(-1.575,.02,2.44),iron); 
    for x in(-2.14,-1.01): box('frame',(.07,.14,2.45),(x,.02,1.22),iron)
    gl=mat('glass',(.03,.05,.05),.12,0.,Specular_IOR_Level=.8); box('gl',(1.1,.02,2.3),(-1.575,.12,1.25),gl); lob=mat('lobby',(1,.72,.4),.6); bsdf(lob).inputs['Emission Color'].default_value=(1,.62,.28,1); plane('lob',1.1,.5,(-1.575,.10,2.12),(math.pi/2,0,0),lob); st['lobby']=bsdf(lob).inputs['Emission Strength']
    for i in range(9): box('bar',(.018,.03,2.3),(-2.08+i*.126,.05,1.25),iron)
    for zz in(.35,1.15,1.9): box('bar',(1.1,.035,.035),(-1.575,.05,zz),iron)
    for i in range(4):
        for zz in(.75,1.52):
            bpy.ops.mesh.primitive_torus_add(major_radius=.1,minor_radius=.012,location=(-1.953+i*.252,.04,zz),rotation=(math.pi/2,0,0)); last('ring',iron,True)
    box('step',(1.6,.55,.17),(-1.575,-.2,.22),marble,.012)
    # shop shutter on the right
    sh=mat('shut',(.24,.29,.33),.45,.5); 
    for i in range(27): cyl('rib',.047,2.0,(1.55,-.02,.22+i*.084),sh,12,(0,math.pi/2,0))
    box('shbox',(2.2,.3,.28),(1.55,-.1,2.5),sh,.02); 
    # floors
    for k,zz in enumerate((3.66,6.82)):
        box('slab',(2.75,1.05,.14),(-.75,-.52,zz),white,.015); 
        for i in range(27): box('bal',(.016,.016,.86),(-2.05+i*.1,-1.0,zz+.5),iron)
        for yy in range(9):
            for x in(-2.05,.55): box('bal',(.016,.016,.86),(x,-.93+yy*.11,zz+.5),iron)
        box('rail',(2.66,.05,.045),(-.75,-1.0,zz+.95),iron,.01); box('rail',(2.66,.03,.03),(-.75,-1.0,zz+.12),iron); 
        for x in(-2.05,.55): box('rail',(.05,1.0,.045),(x,-.5,zz+.95),iron,.01)
        for i in range(13): bpy.ops.mesh.primitive_torus_add(major_radius=.06,minor_radius=.008,major_segments=20,minor_segments=6,location=(-1.95+i*.2,-1.0,zz+.8),rotation=(math.pi/2,0,0)); last('ring',iron,True)
        # balcony door + window: lit glass, shutters
        lit=mat('lit%d'%k,(.03,.04,.05),.15); n=N(lit); p=n.xyz(n.pos()); s=n.val(0.); cur=n.m('ADD',.62,n.m('MULTIPLY',n.m('SINE',n.m('MULTIPLY',p[0],46.)),.18)); fall=n.ss(p[2],zz-.2,zz+2.6,.55,1.15); n.l.new(n.mix(n.ss(p[2],zz,zz+2.4),(1,.50,.18),(1,.66,.34)),n.b.inputs['Emission Color']); n.l.new(n.m('MULTIPLY',s,n.m('MULTIPLY',cur,fall)),n.b.inputs['Emission Strength']); st['win%d'%k]=s
        plane('g',1.2,2.3,(-.75,.2,zz+1.22),(math.pi/2,0,0),lit); plane('g',1.1,1.45,(1.9,.2,zz+1.72),(math.pi/2,0,0),lit)
        for x in(-1.33,-.75,-.17): box('mull',(.05,.06,2.3),(x,.14,zz+1.22),green)
        for x in(1.38,1.9,2.42): box('mull',(.05,.06,1.42),(x,.14,zz+1.75),green)
        box('mull',(1.2,.06,.05),(-.75,.14,zz+1.8),green)
        for x,sg in((-1.65,1),(.15,-1)): shutter(x,zz+1.25,.58,2.3,green)
        for x in(1.08,2.72): shutter(x,zz+1.75,.54,1.42,green)
        box('sill',(1.3,.24,.07),(1.9,-.08,zz+.98),white,.01)
    # things that live here
    ac=poly('exterior_aircon_unit',1.8,(1.55,-.24,3.72)); 
    for v in [v for v in ac.data.vertices if v.co.x>0]: pass
    import bmesh; bm=bmesh.new(); bm.from_mesh(ac.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x<0],context='VERTS'); bm.to_mesh(ac.data); bm.free(); ac.location=(1.35,-.22,4.26); st['ac']=ac
    ch=poly('plastic_monobloc_chair_01',.88,(-.35,-.62,.59),(0,0,-.35)); 
    pl=poly('potted_plant_01',1.0,(-2.55,-.42,.65)); st['pl']=pl; pb=poly('potted_plant_02',.62,(.28,-.55,4.04)); st['pb']=pb
    cloth=[]; cols=[(.75,.75,.72),(.10,.22,.42),(.62,.12,.10),(.78,.70,.55),(.16,.34,.30)]; x=-1.95
    for i,(w,hh) in enumerate(((.42,.62),(.5,.8),(.36,.55),(.62,.72),(.4,.5))):
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=14,y_subdivisions=16,size=1); o=last('cl',mat('cl%d'%i,cols[i],.9)); o.data.transform(Matrix.Rotation(math.pi/2,4,'X')@Matrix.Diagonal((w,hh,1,1))); o.data.transform(Matrix.Translation((0,0,-hh/2))); o.location=(x+w/2,-1.14,4.72); x+=w+.045; o.data.shade_smooth(); cloth.append((o,[v.co.copy() for v in o.data.vertices],i))
    cyl('line',.004,2.7,(-.75,-1.14,4.73),iron,6,(0,math.pi/2,0)); st['cloth']=cloth
    dish=lathe('dish',[(0,0),(.12,.012),(.24,.05),(.33,.10)],mat('dish',(.55,.55,.53),.5),48,(3.02,-.5,6.3)); dish.rotation_euler=(1.0,0,.5); cyl('arm',.015,.6,(3.02,-.25,6.25),iron,8,(1.3,0,0))
    for k,(z0,sag) in enumerate(((6.38,.25),(6.26,.34))):
        cu=bpy.data.curves.new('w','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.009; sp=cu.splines.new('POLY'); sp.points.add(30)
        for i in range(31): u=i/30; sp.points[i].co=(-5+10*u,-.12-.05*k,z0+.3*(u-.5)-sag*4*u*(1-u),1)
        obj('wire',cu,iron); cu.materials.append(iron)
    cyl('drain',.05,12,(-2.42,-.08,6),mat('pvc',(.45,.44,.40),.5),16)
    # lamp post, right foreground side of the pavement
    cyl('post',.055,6.2,(2.62,-1.55,3.1),iron,20,r2=.04); box('arm',(.9,.05,.05),(2.2,-1.55,6.15),iron,.01); head=box('head',(.5,.2,.07),(1.75,-1.55,6.12),iron,.02); le=mat('led',(1,.8,.5),.5); bsdf(le).inputs['Emission Color'].default_value=(1,.66,.32,1); box('led',(.4,.14,.02),(1.75,-1.55,6.075),le); st['led']=bsdf(le).inputs['Emission Strength']
    st['lamp']=spot('lamp',(1.75,-1.55,6.0),(.9,-2.4,0),0,125,.7,.12,(1,.62,.30)).data
    # ground
    box('pave',(16,1.95,.16),(0,-.975,.06),pav); cb=mat('curb',(.6,.6,.58),.8)
    for i in range(16): box('kerb',(.96,.16,.19),(-7.5+i,-2.0,.055),mat('k%d'%i,(.62,.60,.55) if i%2 else (.05,.05,.052),.75),.015)
    n=N(road); wet=n.val(0.); pud=n.ss(n.noise(n.pos(),.55,3),.44,.60); w=n.m('MULTIPLY',wet,n.m('ADD',.55,n.m('MULTIPLY',pud,.45))); old=n.b.inputs['Base Color'].links[0].from_socket; n.l.new(n.mix(n.m('MULTIPLY',w,.6),old,(.008,.009,.011)),n.b.inputs['Base Color']); r=n.b.inputs['Roughness'].links[0].from_socket; n.l.new(n.m('ADD',n.m('MULTIPLY',r,n.m('SUBTRACT',1.,w)),n.m('MULTIPLY',w,.05)),n.b.inputs['Roughness']); st['wet']=wet; plane('road',40,30,(0,-15.05,0),m=road)
    # the car, nose to the left
    e,ms=car('concept',length=4.35); p=dress(ms,(.035,.085,.15),rough=.25); e.rotation_euler=(0,0,math.pi/2); e.location=(.02,-3.15,0); st['car']=e
    for o in e.children_recursive: o.visible_camera=False; o.visible_glossy=False     # only its shadow stays: the car you see is a photographed one (see ask.py)
    D=[]
    for m in {s.material for o in ms for s in o.material_slots if s.material}:
        try:
            if m.name.lower().startswith('tyre'): continue
            n=N(m); nz=n.xyz(n.n.new('ShaderNodeNewGeometry').outputs['Normal'])[2]; d=n.val(0.); f=n.m('MULTIPLY',d,n.m('ADD',.30,n.m('MULTIPLY',n.ss(n.m('ADD',nz,n.m('MULTIPLY',n.noise(n.pos(),7.,4),.5)),.1,1.),.62))); n.over(f,(.50,.35,.21),.95,0.,coat=0.); D.append(d)
        except Exception as x: print('skip',m.name,x)
    st['dust']=D
    # leaves between the sun and the wall: only their shadow is seen
    r=random.Random(4); v=[];f=[]
    for c in range(46):
        cx,cy,cz=[r.gauss(0,1)*q for q in(1.5,.9,1.2)]
        for i in range(34):
            a=[cx+r.gauss(0,.33),cy+r.gauss(0,.33),cz+r.gauss(0,.33)]; A=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1))).normalized(); B=A.orthogonal().normalized(); k=len(v); a=Vector(a); v+=[a+A*.10,a+B*.04,a-A*.10,a-B*.04]; f.append((k,k+1,k+2,k+3))
    me=bpy.data.meshes.new('leaves'); me.from_pydata(v,[],f); lv=obj('leaves',me,mat('leaf',(.05,.1,.03),.8)); lv.visible_camera=False; lv.visible_glossy=False; st['lv']=lv
    d=bpy.data.lights.new('sun','SUN'); d.angle=.012; s=bpy.data.objects.new('sun',d); S.collection.objects.link(s); st['sun']=s
    # the other side of the street, seen only in the paint and glass: warm facades under a bright sky
    o=plane('opp',40,9,(0,-24,4.5),(math.pi/2,0,0),mat('opp',(.45,.36,.26),.9)); o.visible_camera=False
    st['fill']=area('fill',(-3.5,-11,7.5),(0,-3,.8),6,0,(.55,.68,1),sy=1.2).data; st['rim']=area('rim',(1.2,-4.3,5.4),(0,-3.2,.6),1.6,0,(1,.66,.36),sy=.5).data; st['bg']=world((.5,.6,.8),1.,vis=True); c=camera((0,-15.6,2.35),(0,0,2.35),36*13.2/9.7); c.data.shift_y=(3.35-2.35)/9.7; st['cam']=c; return st
#         sun: azimuth from the camera side (+ = from the right), height, strength, colour, softness | sky colour, strength | lamp, windows, wet, dust, age
LK=dict(
 a=dict(az=(-62,-54),el=(24,30),e=4.2,c=(1,.80,.56),s=.012,w=(.42,.55,.80),k=.62,exp=.0,age=0,plant=.62),
 b=dict(az=(22,34),el=(66,63),e=6.4,c=(1,.95,.84),s=.008,w=(.45,.62,.92),k=.85,exp=.1,age=.12,plant=.72),
 c=dict(az=(-20,-20),el=(60,60),e=.25,c=(.8,.88,1),s=.6,w=(.52,.60,.70),k=.55,wet=1.,win0=.8,exp=.62,age=.3,plant=.8),
 d=dict(az=(-40,-40),el=(40,40),e=.05,c=(.5,.65,1),s=.02,w=(.045,.075,.17),k=.5,lamp=700,win0=1.7,lobby=.9,fill=70,exp=.12,age=.45,plant=.88,wet=.12),
 e=dict(az=(48,52),el=(36,34),e=1.3,c=(1,.62,.30),s=.25,w=(.80,.50,.26),k=.72,dust=1.,exp=.42,age=.65,plant=.94),
 f=dict(az=(-66,-66),el=(5,5),e=.0,c=(1,.6,.4),s=.1,w=(.15,.23,.42),k=.62,lamp=330,win0=0.,win1=.5,lobby=.7,fill=60,exp=.18,age=1.,plant=1.12),
 g=dict(az=(-66,-66),el=(5,5),e=.0,c=(1,.6,.4),s=.1,w=(.15,.23,.42),k=.62,lamp=330,win0=1.7,win1=.5,lobby=.7,fill=60,exp=.18,age=1.,plant=1.12))
def pose(k):
    L=LK[k]
    def f(st,u,t):
        az,el=math.radians(lerp(*L['az'],u)),math.radians(lerp(*L['el'],u)); d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); s=st['sun']; s.rotation_euler=d.to_track_quat('Z','Y').to_euler(); s.data.energy=L['e']; s.data.color=L['c']; s.data.angle=L['s']
        st['lv'].location=Vector((2.3 if L['az'][0]<0 else -1.9,0,5.6))+d*7; st['lv'].rotation_euler=(.02*math.sin(t*1.1),.03*math.sin(t*.8+1),.03*math.sin(t*.9)); st['lv'].hide_render=L['e']<1
        st['bg'].inputs[0].default_value=(*L['w'],1); st['bg'].inputs[1].default_value=L['k']; st['lamp'].energy=L.get('lamp',0); st['fill'].energy=L.get('fill',0); st['rim'].energy=L.get('lamp',0)*.45; st['led'].default_value=9. if L.get('lamp') else .02; st['win0'].default_value=L.get('win0',0.); st['win1'].default_value=L.get('win1',0.); st['lobby'].default_value=L.get('lobby',0.); st['wet'].default_value=L.get('wet',0.); st['age'].default_value=L['age']
        for x in st['dust']: x.default_value=L.get('dust',0.)*.92
        st['pl'].scale=(L['plant'],)*3; st['pl'].location.z=.15+.5*L['plant']; st['pb'].scale=(.6+.5*L['age'],)*3; wind=2.4 if k=='e' else 1.
        for o,co,i in st['cloth']:
            o.hide_render=(k in('c',)) or (k=='d' and i%2==0); hh=-min(c.z for c in co)
            for v,c in zip(o.data.vertices,co): q=(-c.z/hh); v.co=(c.x+.02*q*math.sin(t*1.3+i),c.y+wind*(.05*q*q*math.sin(t*1.7*wind+i*1.3+c.x*4)+.012*math.sin(c.x*26+i)*q)-(.10*q*q if wind>1 else 0),c.z)
            o.data.update()
        b3d.S.view_settings.exposure=L['exp']
    return f
SH={k:(1.,30,30,build,pose(k)) if k=='c' else (5.,75 if k in 'dfg' else 30,30,build,pose(k)) for k in 'fgabdec'}
def sides(st=None,build=True):
    """the neighbours: only the wide frame sees them"""
    st=globals()['build']() if build else st; G,I,Wt=[bpy.data.materials[n] for n in('green','iron','white')]
    for o in [o for o in bpy.data.objects if o.name.split('.')[0]=='dado' and o.location.x<-5]: bpy.data.objects.remove(o)
    for zz in(3.75,6.85):
        for x in(-4.5,4.75):
            for sg in(-1,1): shutter(x+sg*.275,zz+1.75,.54,1.42,G,y=-.085)
            box('fr',(1.24,.05,1.56),(x,-.02,zz+1.75),Wt,.01); box('in',(1.10,.02,1.42),(x,-.04,zz+1.75),mat('slot',(.015,.03,.022),.8)); box('sill',(1.34,.26,.07),(x,-.10,zz+.96),Wt,.01)
    sh=mat('shut2',(.30,.13,.09),.5,.4)
    for i in range(27): cyl('rib',.047,1.9,(-4.5,-.03,.22+i*.084),sh,12,(0,math.pi/2,0))
    box('shbox',(2.1,.3,.28),(-4.5,-.1,2.5),sh,.02); box('fr',(1.2,.06,1.15),(4.75,-.05,1.75),Wt,.01); box('gl',(1.04,.02,.99),(4.75,-.09,1.75),mat('glw',(.02,.03,.035),.12))
    for i in range(8): box('bar',(.018,.03,1.05),(4.29+i*.131,-.13,1.75),I)
    for zz in(1.32,1.75,2.18): box('bar',(1.1,.03,.03),(4.75,-.13,zz),I)
    return st
if __name__=='__main__': main('askbg',SH,1080,1920)
