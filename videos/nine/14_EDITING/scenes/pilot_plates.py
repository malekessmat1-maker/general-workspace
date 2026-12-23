"""خمس دقايق: one still for every camera position in the episode, plus the mattes that let drawn people stand behind the car.
  near   his place on the kerb, waist up        close  the same, face only         door   he stands under number 5      two / two2  with عم رجب (the chair has moved closer and nobody mentions it)
  spot   the clean patch, from above            park   the car before it leaves    bonnet the bonnet, close             nose:0,.5,1 the car's face: awake, sleepy, shut
  eve    his place in the evening               homem / parkm  mattes of the car
  pilot_plates.py extra near:0-0 ..."""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from pilot_set import *; import pilot_set as ps
def cam(st,e,t,lens,f=0,foc=None):
    k=st['cam']; e,t=Vector(e),Vector(t); k.location=e; k.rotation_euler=(t-e).to_track_quat('-Z','Y').to_euler(); k.data.lens=lens; k.data.dof.use_dof=bool(f)
    if f: k.data.dof.aperture_fstop=f; k.data.dof.focus_distance=foc or (t-e).length
def sun(st,q,t=0.):
    ps.clock(st,.5,t); az=math.radians(lerp(-72,66,q)); el=math.radians(24+44*math.sin(math.pi*min(1,.08+q*.86))); d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); s=st['sun']; hi=math.sin(el); s.rotation_euler=d.to_track_quat('Z','Y').to_euler(); s.data.energy=3.6+2.4*hi; s.data.color=lerp((1,.74,.48),(1,.96,.88),sm((el-.42)/.7)); st['lv'].location=Vector((lerp(2.3,-1.9,q),0,5.6))+d*7
def chair(x,a=.25):
    for o in bpy.data.objects:
        if 'monobloc' in o.name and o.parent is None: o.location.x=x; o.rotation_euler.z=a
SX=-.2                                                            # where he kneels
def near(st,u,t): st['light'](st,.38,t); chair(1.6); cam(st,(SX,-5.2,1.1),(SX,-.95,.93),60,.8)
def close(st,u,t): st['light'](st,.38,t); chair(1.6); cam(st,(SX,-5.2,1.12),(SX,-.95,1.02),120,1.1)
def door(st,u,t): st['light'](st,.38,t); cam(st,(-1.45,-9.4,1.75),(-1.45,-.95,1.66),55)
def two(st,u,t): st['light'](st,.6,t); cam(st,(.42,-5.9,1.02),(.42,-.95,.86),50,1.3)
def two2(st,u,t): sun(st,.80); chair(.42,.1); cam(st,(.12,-5.2,1.02),(.12,-.95,.88),60,1.1)
def spot2(st,u,t): sun(st,.62); chair(9.); cam(st,(CX+.1,-8.4,6.4),(CX,CY+.45,.1),44)
def park(st,u,t): wait(st,.3,t); st['c'].lids(1)
def bonnet(st,u,t): tc.back(st,1,4.2); cam(st,(-2.0,-5.7,1.95),(-1.12,-3.2,.80),62,2.2)
def nose(st,u,t): tc.back(st,1,4.2); chair(9.); st['c'].lids((.8,.42,0.)[int(round(u*2))]); cam(st,(-7.4,-7.3,1.25),(-2.35,-3.05,.98),50,2.)
def eve(st,u,t):
    if 'ev' not in st: st['ev']=sd.pose('g')
    st['ev'](st,.5,t); st['lv'].hide_render=True; chair(.95,.25); cam(st,(SX,-6.6,1.1),(SX,-.95,1.0),52,1.2)
def matte(fn):
    def f(st,u,t):
        fn(st,u,t)
        if 'mt' not in st:
            c=st['c']; keep=set(c.root.children_recursive)|{c.root}
            for o in bpy.data.objects:
                if o not in keep and o.type in('MESH','CURVE','FONT','LIGHT','SURFACE'): o.hide_render=True
            m=bpy.data.materials.new('mt'); m.use_nodes=True; m.node_tree.nodes.clear(); e=m.node_tree.nodes.new('ShaderNodeEmission'); o_=m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],o_.inputs[0]); bpy.context.view_layer.material_override=m; st['mt']=1; b3d.S.cycles.use_denoising=False
        st['bg'].inputs[1].default_value=0; b3d.S.view_settings.exposure=0
        for o in bpy.data.objects:
            if o.type=='LIGHT' or o==st.get('lv'): o.hide_render=True
    return f
st1=stage_; one=lambda n,b,f:(1.,90,n,b,f)
SH2=dict(near=one(90,stage_(),near),close=one(90,stage_(),close),door=one(90,stage_(),door),two=one(90,stage_(),two),two2=one(90,stage_(),two2),spot2=one(80,stage_(),spot2),eve=one(110,stage_(),eve),park=one(90,stage_(),park),bonnet=one(110,stage_(True),bonnet),nose=(1.,15,90,stage_(True),nose),homem=(4.2,1,10,stage_(True),matte(home)),parkm=one(10,stage_(),matte(park)))
_go=ps.stage_
def shown(fn):                                                     # the parked, empty car
    def f(st,u,t): [setattr(o,'hide_render',False) for o in st['kids']]; fn(st,u,t)
    return f
SH2['park']=one(90,stage_(),shown(park)); SH2['parkm']=one(10,stage_(),shown(matte(park)))
# one build, many stills: street (empty) and street with the loaded car
A_=[near,close,door,two,two2,spot2,eve,shown(park),shown(matte(park))]; B_=[bonnet,lambda st,u,t:nose(st,0,t),lambda st,u,t:nose(st,.5,t),lambda st,u,t:nose(st,1,t)]
NAMES=dict(seta='near close door two two2 spot2 eve park parkm'.split(),setb='bonnet nose_a nose_b nose_c'.split())
def many(L):
    def f(st,u,t):
        i=int(round(t*30)); [setattr(o,'hide_render',True) for o in st['kids']] if L is A_ and i<7 else None; st['bg'].inputs[1].default_value=.8
        if L is A_ and i>0: pass
        chair(.95,.25); st['cam'].data.dof.use_dof=False; L[i](st,0.,0.)
    return f
SH2['seta']=(8/30,1,100,stage_(),many(A_)); SH2['setb']=(3/30,1,100,stage_(True),many(B_))
if __name__=='__main__': main('pilot',SH2,1920,1080)
