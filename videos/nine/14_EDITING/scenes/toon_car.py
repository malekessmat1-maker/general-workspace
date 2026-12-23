"""The Samurai's car for the cartoon: a realistic 1980s Japanese coupe that can act.
Base model: "Toyota AE86 Sprinter Trueno Zenki" by TinoD2 (Sketchfab), CC Attribution. Changed here: repainted, badges and plate text removed,
wheels, steering and both pop-up headlights rigged. The two lamps open and close separately, so the car can blink, squint and wink.

  toon_car.py test NAME...      small stills      toon_car.py render NAME...
"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); import b3d; from b3d import *; import bmesh
b3d.OUT='/home/user/nine/raw/'
GLB='/home/user/nine/car/ae86/ae86.glb'


def glass(name,tint,flute=0.,dust=0.):
    """thin real glass: you see through it, it mirrors the street at a slant, and it carries a little dust"""
    m=bpy.data.materials.new(name); m.use_nodes=True; q=N(m); q.n.clear(); out=q.n.new('ShaderNodeOutputMaterial'); tr=q.n.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(*tint,1); gl=q.n.new('ShaderNodeBsdfGlossy'); gl.inputs['Color'].default_value=(1,1,1,1); gl.inputs['Roughness'].default_value=.012
    fr=q.n.new('ShaderNodeFresnel'); fr.inputs[0].default_value=1.52; mx=q.n.new('ShaderNodeMixShader'); tc=q.n.new('ShaderNodeTexCoord').outputs['Object']
    if flute:
        p=q.xyz(tc); h=q.m('ADD',q.m('ABSOLUTE',q.m('SINE',q.m('MULTIPLY',p[0],flute))),q.m('MULTIPLY',q.m('ABSOLUTE',q.m('SINE',q.m('MULTIPLY',p[2],flute*.22))),.6)); b=q.n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.55; b.inputs['Distance'].default_value=.0016; q.l.new(h,b.inputs['Height']); q.l.new(b.outputs[0],gl.inputs['Normal']); q.l.new(b.outputs[0],fr.inputs['Normal']); q.l.new(q.mix(q.ss(h,.1,1.5),(.70,.73,.74),(1.,1.,1.)),tr.inputs[0])
    bk=q.m('SUBTRACT',1.,q.n.new('ShaderNodeNewGeometry').outputs['Backfacing']); q.l.new(q.m('MULTIPLY',bk,q.m('ADD',q.m('MULTIPLY',fr.outputs[0],1.25),.012,clamp=True)),mx.inputs[0]); q.l.new(tr.outputs[0],mx.inputs[1]); q.l.new(gl.outputs[0],mx.inputs[2]); df=q.n.new('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value=(.42,.37,.30,1); m2=q.n.new('ShaderNodeMixShader')
    q.l.new(q.ss(q.noise(tc,7.,6.),.36,.74,dust*.25,dust*1.3),m2.inputs[0]); q.l.new(mx.outputs[0],m2.inputs[1]); q.l.new(df.outputs[0],m2.inputs[2]); q.l.new(m2.outputs[0],out.inputs[0]); return m
class Coupe:
    """nose towards -Y, metres, wheels on z=0. lids(l,r): 0 closed .. 1 open. roll(metres), steer(radians), sit(front,rear) in metres"""
    def __init__(s,paint=(.012,.085,.095),length=4.2):
        old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=GLB); bpy.context.view_layer.update(); new=[o for o in bpy.data.objects if o not in old]
        M=[o for o in new if o.type=='MESH']
        for o in M: w=o.matrix_world.copy(); o.parent=None; o.data.transform(w); o.matrix_world=Matrix()
        for o in [o for o in new if o.type!='MESH']: bpy.data.objects.remove(o)
        P=[v.co for o in M for v in o.data.vertices]; k=length/(max(p.y for p in P)-min(p.y for p in P)); cy=(max(p.y for p in P)+min(p.y for p in P))/2; lo=min(p.z for p in P)
        for o in M: o.data.transform(Matrix.Scale(k,4)@Matrix.Translation((0,-cy,-lo)))
        s.k=k; E=lambda n: s._e(n); s.root=E('car'); s.body=E('body'); s.body.parent=s.root; s.wheels={}; s.lid={}; s.tyre={o.name[:2]:o for o in M if '_Wheel_Tire' in o.name}
        for o in list(M):
            n=o.name
            if 'Trueno' in n or n.startswith('CarBody_Shadow'): bpy.data.objects.remove(o); continue
            if n.startswith('Headlights'): s._lids(o); continue
            if n[:2] in('FL','FR','RL','RR'):
                h=s.wheels.get(n[:2]) or s._hub(n[:2]); (s._stick(o,h['spin'] if '_Wheel' in n else h['steer'])); continue
            if n.startswith('SteeringWheel'): s.sw=o
            o.parent=s.body
        s._paint(paint); s._eyes()
    def _e(s,n): o=bpy.data.objects.new(n,None); b3d.S.collection.objects.link(o); return o
    def _stick(s,o,p):
        bpy.context.view_layer.update(); o.data.transform(Matrix.Translation(-p.matrix_world.translation)); o.parent=p
    def _hub(s,n):
        t=s.tyre[n]; P=[v.co for v in t.data.vertices]; c=Vector([(max(p[i] for p in P)+min(p[i] for p in P))/2 for i in range(3)])
        a=s._e(n+'_steer'); a.location=c; a.parent=s.root; b=s._e(n+'_spin'); b.parent=a; s.r=(max(p.z for p in P)-min(p.z for p in P))/2; s.wheels[n]=dict(steer=a,spin=b); return s.wheels[n]
    def _lids(s,o):
        """each lamp pod turns about a hinge at its back lower edge"""
        for sg,n in((1,'L'),(-1,'R')):
            q=o.copy(); q.data=o.data.copy(); b3d.S.collection.objects.link(q); bm=bmesh.new(); bm.from_mesh(q.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x*sg<0],context='VERTS'); bm.to_mesh(q.data); bm.free()
            if n not in s.lid: h=s._e('lid'+n); h.location=(0,(-178-3.5)*s.k,66*s.k); h.parent=s.body; s.lid[n]=h
            s._stick(q,s.lid[n])
        bpy.data.objects.remove(o)
    def _eyes(s):
        """lenses that can light up: glow(0) off, 1 daylight, 3 high beam"""
        s.gl=[]
        for h in s.lid.values():
            for o in h.children:
                if 'LampCovers' not in o.name: continue
                m=glass('lens',(.93,.95,.95),flute=430.,dust=.05); q=N(m); g=q.val(.10); s.gl.append(g); c=[v.co for v in o.data.vertices]; mid=[(max(p[i] for p in c)+min(p[i] for p in c))/2 for i in(0,2)]; wd=(max(p.x for p in c)-min(p.x for p in c))/2
                p=q.xyz(q.n.new('ShaderNodeTexCoord').outputs['Object']); dx=q.m('SUBTRACT',p[0],mid[0]); dz=q.m('SUBTRACT',p[2],mid[1]); d=q.m('SQRT',q.m('ADD',q.m('MULTIPLY',dx,dx),q.m('MULTIPLY',dz,dz))); core=q.ss(d,wd*1.0,wd*.05)
                e=q.n.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.90,.72,1); q.l.new(q.m('MULTIPLY',g,q.m('ADD',.25,q.m('MULTIPLY',core,2.2))),e.inputs[1]); ad=q.n.new('ShaderNodeAddShader'); out=next(x for x in q.n if x.type=='OUTPUT_MATERIAL'); q.l.new(out.inputs[0].links[0].from_socket,ad.inputs[0]); q.l.new(e.outputs[0],ad.inputs[1]); q.l.new(ad.outputs[0],out.inputs[0])
                o.data=o.data.copy(); o.data.materials.clear(); o.data.materials.append(m)
    def bonnet(s,y,x=0.):
        """height of the bodywork at (x,y), in body space"""
        best=0.
        for o in s.body.children:
            if o.type=='MESH' and 'Primary' in o.name:
                for v in o.data.vertices:
                    if abs(v.co.y-y)<.09 and abs(v.co.x-x)<.35 and v.co.z>best: best=v.co.z
        return best
    def glow(s,v):
        for g in s.gl: g.default_value=v
    def lids(s,l,r=None):
        r=l if r is None else r
        for n,v in(('L',l),('R',r)): s.lid[n].rotation_euler=((1-v)*math.radians(58),0,0)      # above 1 it rolls its eyes
    def roll(s,d):
        for w in s.wheels.values(): w['spin'].rotation_euler=(d/s.r,0,0)
    def steer(s,a):
        for n in('FL','FR'): s.wheels[n]['steer'].rotation_euler=(0,0,a)
    def sit(s,f,r):
        """suspension: front and rear drop in metres"""
        s.body.location=(0,0,-(f+r)/2); s.body.rotation_euler=(math.atan2(f-r,2.4),0,0)
    def _paint(s,c):
        g={m.name.split('.')[0]:m for m in bpy.data.materials}
        def new(n,col,ro,me=0.,**k): m=mat(n,col,ro,me,**k); [setattr(sl,'material',m) for o in bpy.data.objects if o.type=='MESH' for sl in o.material_slots if sl.material and sl.material.name.split('.')[0]==n and sl.material is not m]; return m
        def world_dust(m,amt,rgh=.62,col=(.36,.30,.225)):
            """street dust: thick on the sills and behind the wheels, thin and streaky above"""
            q=N(m); P=q.n.new('ShaderNodeTexCoord').outputs['Object']; p=q.xyz(P); low=q.ss(p[2],.50,.10); st=q.noise(q.vm('MULTIPLY',P,(9.,9.,1.6)),1.,5.); fine=q.noise(P,38.,6.); up=q.ss(q.xyz(q.n.new('ShaderNodeNewGeometry').outputs['Normal'])[2],.55,.95)
            f=q.m('ADD',q.m('MULTIPLY',low,q.ss(st,.36,.68,.10,.85)),q.m('MULTIPLY',up,q.ss(fine,.40,.66,.06,.24)),clamp=True); f=q.m('MULTIPLY',f,amt); q.over(f,col=col,rough=rgh,metal=0.,coat=0.); return q
        p=new('Primary',c,.32,.30,Coat_Weight=1.,Coat_Roughness=.025,Coat_IOR=1.55); q=N(p); tc=q.n.new('ShaderNodeTexCoord').outputs['Object']; v=q.n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=2400; q.l.new(tc,v.inputs['Vector']); f=q.xyz(v.outputs['Color'])[0]; q.l.new(q.ss(f,0.,1.,.26,.46),q.b.inputs['Roughness'])
        fade=q.ss(q.noise(tc,1.7,3.),.35,.70); up=q.ss(q.xyz(q.n.new('ShaderNodeNewGeometry').outputs['Normal'])[2],.35,.95); q.l.new(q.mix(q.m('MULTIPLY',fade,q.m('ADD',.25,q.m('MULTIPLY',up,.55))),c,tuple(x*.75+.035 for x in c)),q.b.inputs['Base Color'])      # thirty summers of sun on the top surfaces
        q.l.new(q.ss(q.noise(tc,3.1,6.),.42,.74,.02,.13),q.b.inputs['Coat Roughness'])                   # polished by hand, unevenly
        o=q.n.new('ShaderNodeBump'); o.inputs['Strength'].default_value=.05; o.inputs['Distance'].default_value=.0012; q.l.new(q.noise(tc,210.,1.),o.inputs['Height']); q.l.new(o.outputs[0],q.b.inputs['Coat Normal']); world_dust(p,.55)
        x=new('Secondary',(.020,.021,.022),.46,0.,Coat_Weight=.25,Coat_Roughness=.2); bump(x,900,.12,.0006); world_dust(x,.50)
        for n,cc,r in(('Trim1',(.024,.024,.025),.56),('Trim2',(.020,.020,.021),.48)): x=new(n,cc,r); bump(x,1400,.16,.0005); q=N(x); q.l.new(q.mix(q.ss(q.noise(q.n.new('ShaderNodeTexCoord').outputs['Object'],6.,5.),.40,.72),cc,tuple(z*2.6 for z in cc)),q.b.inputs['Base Color']); world_dust(x,.22)
        x=new('TireMaterial',(.022,.021,.020),.86); q=N(x); q.l.new(q.mix(q.ss(q.noise(q.n.new('ShaderNodeTexCoord').outputs['Object'],14.,6.),.38,.72),(.017,.017,.017),(.085,.074,.060)),q.b.inputs['Base Color'])
        x=new('RimMaterial',(.66,.67,.69),.17,1.); q=N(x); d=q.ss(q.noise(q.n.new('ShaderNodeTexCoord').outputs['Object'],17.,6.),.46,.76); q.over(q.m('MULTIPLY',d,.42),col=(.10,.085,.07),rough=.6,metal=.2)
        new('Mirror',(.9,.9,.9),.02,1.); new('Reflector',(.90,.91,.92),.10,1.); new('TailightFrame',(.02,.02,.02),.4); new('Brake_Disc',(.42,.40,.38),.34,1.); new('BrakeCaliper',(.10,.10,.10),.5,.6)
        new('Interior',(.115,.085,.060),.88); new('InteriorPlastic',(.050,.044,.038),.55); new('InteriorPlastic2',(.028,.026,.024),.5); new('Seatbelt',(.045,.042,.040),.85); new('SteeringWheel',(.020,.018,.017),.45)
        w=glass('screen',(.82,.89,.85),dust=.035); [setattr(sl,'material',w) for o in bpy.data.objects if o.type=='MESH' for sl in o.material_slots if sl.material and sl.material.name.split('.')[0]=='Windows']
        lp=mat('plate',(.80,.80,.77),.38,.0,Coat_Weight=.4); [setattr(sl,'material',lp) for o in bpy.data.objects if o.type=='MESH' for sl in o.material_slots if sl.material and sl.material.name.split('.')[0]=='LicensePlate']

def set_():
    """an Egyptian street at breakfast time, borrowed from the street builder, with the acting car in it"""
    import street3d as sd; st={}
    def car(n,length=4.35,**k): st['c']=Coupe(); st['c'].lids(1); st['c'].sit(0,0); return st['c'].root,[o for o in st['c'].root.children_recursive if o.type=='MESH']
    sd.car=car; sd.dress=lambda ms,*a,**k: None; q=sd.build(); q.update(st); st=q
    for n in [o for o in bpy.data.objects if o.name=='dado']: bpy.data.objects.remove(n)     # overlaps its neighbour in the wide frame
    w=bpy.data.materials['wall']; box('next',(9,.5,14),(11.6,-.1,7),w); box('next2',(9,.06,1.05),(11.6,-.38,.68),bpy.data.materials['marble_01'] if 'marble_01' in bpy.data.materials else w); box('prev',(9,.5,14),(-11.6,-.1,7),w)
    for o in st['car'].children_recursive: o.visible_camera=True; o.visible_glossy=True
    st['car'].rotation_euler=(0,0,-math.pi/2); st['car'].location=(.25,-3.25,0); L=dict(sd.LK['a'],age=.25,k=.8,exp=.15); sd.LK['t']=L; st['light']=sd.pose('t')
    c=bpy.data.objects.get('cam') or b3d.S.camera; b3d.S.camera=c; st['cam']=c; e=Vector((.1,-12.6,1.35)); c.location=e; c.rotation_euler=(Vector((.1,0,1.62))-e).to_track_quat('-Z','Y').to_euler(); c.data.lens=50; c.data.shift_x=c.data.shift_y=0; c.data.dof.use_dof=False; return st
def face(st,u,t):
    """a blink, a long look, a slow suspicious squint, a wink"""
    st['light'](st,.5,0.); c=st['c']; K=[(0,1,1),(.5,1,1),(.58,0,0),(.68,1,1),(1.5,1,1),(2.0,.45,.45),(2.9,.45,.45),(3.1,1,1),(3.5,1,1),(3.6,1,0),(3.85,1,0),(3.95,1,1),(9,1,1)]
    for a,b in zip(K,K[1:]):
        if a[0]<=t<b[0]: q=(t-a[0])/(b[0]-a[0]); q=q*q*(3-2*q); c.lids(a[1]+(b[1]-a[1])*q,a[2]+(b[2]-a[2])*q)
    b=.012*math.sin(t*9)*math.exp(-3*max(0,t-.6))*(t>.6); c.sit(b,-b*.4)
def head(st,u,t):
    face(st,u,t); c=st['cam']; e=Vector((-5.6,-7.6,1.15)); c.location=e; c.rotation_euler=(Vector((-.9,-3.2,.62))-e).to_track_quat('-Z','Y').to_euler(); c.data.lens=62
def rope(n,P,r,m,par,sag=0.,k=14):
    """a rope through points P, each span hanging by sag"""
    pts=[]
    for a,b in zip(P,P[1:]):
        a,b=Vector(a),Vector(b)
        for i in range(k): u=i/k; q=a.lerp(b,u); q.z-=sag*4*u*(1-u); pts.append(q)
    pts.append(Vector(P[-1])); cu=bpy.data.curves.new(n,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    cu.materials.append(m); o=bpy.data.objects.new(n,cu); b3d.S.collection.objects.link(o); o.parent=par; return o
def load(c):
    """three hours later: a fridge on the roof, a carpet, two chairs, wedding ribbon. Everything rides on the body, so it sways with it"""
    from street3d import tx; B=c.body; K=[]
    def on(o): o.parent=B; K.append(o); return o
    top=1.278; en=mat('enamel',(.60,.72,.62),.22,0.,Coat_Weight=.9,Coat_Roughness=.05); n=N(en); d=n.ss(n.noise(n.pos(),3.,5),.50,.72); n.l.new(n.mix(d,(.60,.72,.62),(.50,.60,.50)),n.b.inputs['Base Color'])
    ch=mat('chr',(.8,.8,.8),.12,1.); blk=mat('blk',(.02,.02,.02),.6); bl=tx('floral_jacquard',2.2); x0,y0=0.,.42; H_=.60
    on(box('blanket',(1.02,1.42,.035),(x0,y0,top+.02),bl,.016)); 
    for sx in(-1,1): on(box('hang',(.02,1.30,.16),(x0+sx*.52,y0,top-.05),bl,.008,rot=(0,sx*.22,0)))
    z=top+.04+.32; F_=bpy.data.objects.new('fr',None); b3d.S.collection.objects.link(F_); F_.parent=B; F_.location=(x0,y0,z); F_.rotation_euler=(0,math.pi/2,0); D=H_/2      # lying on its side, doors towards us
    def fr(o): o.parent=F_; K.append(o)
    fr(box('fridge',(.64,1.52,H_-.09),(0,0,-.045),en,.045,seg=6)); fr(box('door1',(.63,.97,.075),(0,.265,D-.035),en,.034,seg=6)); fr(box('door2',(.63,.50,.075),(0,-.500,D-.035),en,.034,seg=6)); fr(box('gap',(.60,1.48,.03),(0,0,D-.085),blk)); fr(box('kick',(.56,.03,.05),(0,.755,D-.06),blk,.006))
    for yy,l in((.02,.30),(-.38,.18)):
        fr(box('hd',(.024,l,.024),(-.24,yy,D+.040),ch,.010)); [fr(box('hs',(.020,.022,.04),(-.24,yy+q*l*.42,D+.018),ch,.004)) for q in(-1,1)]
    fr(box('plate',(.05,.16,.006),(-.22,-.60,D+.004),ch,.002)); T=z+.32
    ro=mat('rope',(.80,.52,.10),.75); bump(ro,900,.25,.002) if 'bump' in globals() else None
    for yy in(y0-.58,y0+.0,y0+.60): on(rope('rp',[(-.565,yy+.02,top-.035),(-.315,yy,T-.03),(-.28,yy,T+.012),(.29,yy,T+.012),(.325,yy,T-.03),(.345,yy,z-.27),(.565,yy-.02,top-.035)],.0085,ro,B,.003))
    on(rope('rp',[(-.28,y0-.58,T+.015),(.28,y0,T+.015),(-.28,y0+.60,T+.015)],.0085,ro,B)); on(rope('loose',[(.575,y0-.60,top-.03),(.70,y0-.70,top-.42),(.735,y0-.68,top-.70)],.0085,ro,B,-.03))
    cm=mat('rug',(.30,.035,.03),.95); n=N(cm); p=n.xyz(n.n.new('ShaderNodeTexCoord').outputs['Object']); st1=n.ss(n.m('ABSOLUTE',n.m('SUBTRACT',n.m('ABSOLUTE',p[2]),.70)),.05,.02); mo=n.ss(n.noise(n.n.new('ShaderNodeTexCoord').outputs['Object'],26.,2),.52,.56); n.l.new(n.mix(st1,n.mix(mo,(.30,.030,.028),(.10,.035,.06)),(.62,.46,.26)),n.b.inputs['Base Color']); bump(cm,700,.3,.003)
    ca=cyl('carpet',.10,1.80,(-.16,y0+.02,T+.10),cm,40,(math.pi/2,0,0)); on(ca); bpy.ops.mesh.primitive_torus_add(major_radius=.055,minor_radius=.012,location=(-.16,y0-.885,T+.10),rotation=(math.pi/2,0,0)); on(last('swirl',cm,True))
    for i,(x,yy,a) in enumerate(((.10,y0+.24,.10),(.12,y0+.27,.26))):
        o=poly('plastic_monobloc_chair_01',.86,(0,0,0),(math.pi,0,a)); bpy.context.view_layer.update(); lo=min((o.matrix_world@v.co).z for v in o.data.vertices); o.location=(x,yy,T-lo+.01+i*.075); on(o)
    on(rope('rp',[(-.30,y0+.30,T+.0),(-.05,y0+.26,T+.40),(.20,y0+.22,T+.38),(.33,y0+.20,T-.02)],.0085,ro,B,.02))
    # wedding ribbon: a white V on the bonnet and a bow
    sa=mat('satin',(.86,.84,.80),.28,0.,Sheen_Weight=.6)
    def rib(P,w=.052):
        v=[];f=[]; P=[Vector(p) for p in P]; Q=[]
        for a,b in zip(P,P[1:]): Q+=[a.lerp(b,i/10) for i in range(10)]
        Q.append(P[-1])
        for i,p in enumerate(Q): t=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized(); sd=t.cross(Vector((0,0,1))).normalized()*w/2; v+=[p-sd,p+sd]
        for i in range(len(Q)-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
        me=bpy.data.meshes.new('rib'); me.from_pydata(v,[],f); o=obj('rib',me,sa); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.002; return on(o)
    bz=lambda y: c.bonnet(y)
    for sx in(-1,1): rib([(sx*.60,-.78,bz(-.78)+.012),(sx*.40,-1.22,bz(-1.22)+.012),(sx*.02,-1.86,bz(-1.86)+.012)])
    for i in range(9):
        a=i*2*math.pi/9; bpy.ops.mesh.primitive_torus_add(major_radius=.045,minor_radius=.013,major_segments=28,minor_segments=8,location=(.055*math.cos(a),-1.80+.055*math.sin(a),bz(-1.80)+.045),rotation=(math.pi/2-.35,0,a+math.pi/2)); o=last('bow',sa,True); o.scale=(1,.42,1.9); on(o)
    return K
def back(st,u,t):
    """it comes home: nose dips as it stops, the load leans on after it"""
    c=st['c']
    if 'load' not in st: st['load']=load(c)
    st['light'](st,.9,0.); q=t-.9; b=.028*math.sin(q*8.5)*math.exp(-2.6*max(q,0))*(q>0)+(.03*sm_(t/.9) if q<=0 else .03*math.exp(-4*q)); c.sit(.035+b,.075-b*.5); d=1.9*(1-eo_(min(1,t/.9))); st['car'].location.x=.25+d; c.roll(-d); c.lids(.8 if t<1.6 else .42)
sm_=lambda x:max(0,min(1,x))**2*(3-2*max(0,min(1,x))); eo_=lambda x:1-(1-x)**3
def back34(st,u,t):
    back(st,u,t); k=st['cam']; e=Vector((-6.3,-8.6,1.25)); k.location=e; k.rotation_euler=(Vector((-.25,-3.1,1.02))-e).to_track_quat('-Z','Y').to_euler(); k.data.lens=50
SH={'back':(4.2,2,40,set_,back),'back34':(4.2,2,40,set_,back34),'side':(4.2,2,40,set_,face),'face':(4.2,2,40,set_,head)}
if __name__=='__main__': main('toon',SH,1920,1080)
