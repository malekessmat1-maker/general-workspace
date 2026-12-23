"""خمس دقايق: the stage, ready before its actor. Same street and same coupe as toon_car.py, camera locked, 16:9.
  wait   shots 1, 2, 11, 19, 27, 29: morning, number 5 over the door, and the clean patch the car left on a dusty road
  clock  shot 6: the sun goes over while he counts, every shadow turns like a hand. Every frame rendered: fast shadows cannot be blended
  spot   the patch from above
  home   shot 21: the car comes back, loaded
  pilot_set.py test NAME:u ... | render [NAMES]"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from toon_car import *; import toon_car as tc, street3d as sd, numpy as np, os
FONT='/home/user/nine/font/arb.ttf'; CX,CY=.25,-3.25                     # where the car always stands
def footprint(c,px=100):
    """the coupe seen from above, as a soft mask: what the dust never reached. Returns image, size in metres"""
    bpy.context.view_layer.update(); L,Wd=5.2,2.8; h,w=int(L*px),int(Wd*px); lo=np.full(h,1e9); hi=np.full(h,-1e9)
    for o in c.root.children_recursive:
        if o.type!='MESH': continue
        n=len(o.data.vertices); a=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',a); a=a.reshape(-1,3); M=np.array(c.root.matrix_world.inverted()@o.matrix_world); a=a@M[:3,:3].T+M[:3,3]
        i=np.clip(((a[:,1]+L/2)*px).astype(int),0,h-1); np.minimum.at(lo,i,a[:,0]); np.maximum.at(hi,i,a[:,0])
    pad=lambda q,f,e:f(np.lib.stride_tricks.sliding_window_view(np.pad(q,14,constant_values=e),29),axis=1)                # close the gaps between sparse vertices, keep the mirrors
    has=hi>lo; hi=np.where(has,hi,-9.); lo=np.where(has,lo,9.); hi=pad(pad(hi,np.max,-9.),np.min,-9.); lo=pad(pad(lo,np.min,9.),np.max,9.)
    x=(np.arange(w)+.5)/px-Wd/2; m=np.where(hi>lo,1.,0.)[:,None]*(x[None]>lo[:,None])*(x[None]<hi[:,None]); k=np.hanning(9); k/=k.sum()
    for ax in(0,1): m=np.apply_along_axis(lambda q:np.convolve(q,k,'same'),ax,m)
    im=bpy.data.images.new('foot',w,h,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.dstack([m,m,m,np.ones_like(m)]).astype(np.float32).ravel()); return im,(Wd,L)
def patch(im,size):
    """road: a skin of pale dust everywhere except under the car, oil where the engine sits, four dark tyre marks"""
    n=N(bpy.data.materials['asphalt_04']); P=n.pos(); p=n.xyz(P); wob=n.m('MULTIPLY',n.m('SUBTRACT',n.noise(P,16.,6),.5),.055)
    lx=n.m('ADD',n.m('SUBTRACT',p[1],CY),wob); ly=n.m('ADD',n.m('SUBTRACT',p[0],CX),wob); cb=n.n.new('ShaderNodeCombineXYZ')          # the car lies along x, nose to the left
    n.l.new(n.m('ADD',n.m('DIVIDE',n.m('MULTIPLY',lx,-1.),size[0]),.5),cb.inputs[0]); n.l.new(n.m('ADD',n.m('DIVIDE',ly,size[1]),.5),cb.inputs[1])
    t=n.n.new('ShaderNodeTexImage'); t.image=im; t.extension='CLIP'; n.l.new(cb.outputs[0],t.inputs[0]); foot=n.ss(n.xyz(t.outputs[0])[0],.36,.66)
    # two tracks swing out into the street: he left in a hurry
    dx=n.m('MAXIMUM',n.m('SUBTRACT',CX-1.25,p[0]),0.); bend=n.m('MULTIPLY',n.m('MULTIPLY',dx,dx),-.105); tr=n.val(0.)
    for sy in(-.70,.70):
        e=n.m('ABSOLUTE',n.m('SUBTRACT',n.m('SUBTRACT',p[1],CY+sy),bend)); g=n.m('MULTIPLY',n.ss(e,.105,.075),n.ss(p[0],CX-1.2,CX-1.35)); rib=n.ss(n.m('ABSOLUTE',n.m('SINE',n.m('MULTIPLY',n.m('SUBTRACT',n.m('SUBTRACT',p[1],CY+sy),bend),90.))),.15,.5,.45,1.); tr=n.m('MAXIMUM',tr,n.m('MULTIPLY',g,rib))
    foot=n.m('MAXIMUM',foot,n.m('MULTIPLY',tr,n.ss(n.noise(P,9.,4),.25,.55,.45,.95)))
    dust=n.m('MULTIPLY',n.m('SUBTRACT',1.,foot),n.ss(n.noise(P,2.2,6),.22,.70,.45,.92)); road=n.ss(p[1],-6.6,-4.6); n.over(n.m('MULTIPLY',dust,n.m('ADD',.35,n.m('MULTIPLY',road,.42))),(.40,.315,.215),.95)
    n.over(n.m('MULTIPLY',foot,.50),(.045,.043,.042),.82)
    def blot(x,y,r,s,k=.9): d=n.vm('DISTANCE',P,(x,y,0)); return n.m('MULTIPLY',n.ss(n.m('ADD',d,n.m('MULTIPLY',n.m('SUBTRACT',n.noise(P,s,5),.5),r*1.5)),r,r*.55),k)
    oil=blot(CX-1.12,CY+.06,.27,7.)
    for x,y,r in((-1.62,-.22,.09),(-.78,-.16,.12),(-.52,.20,.055),(1.38,.05,.10)): oil=n.m('MAXIMUM',oil,blot(CX+x,CY+y,r,14.))
    n.over(oil,(.010,.009,.009),.22); return n
def number(t='٥'):
    """a blue enamel house number, screwed on slightly crooked"""
    bl=mat('enam',(.012,.055,.24),.16,0.,Coat_Weight=1.,Coat_Roughness=.04); wh=mat('enw',(.80,.80,.76),.25,0.,Coat_Weight=.6); q=N(bl); q.over(q.m('MULTIPLY',q.ss(q.noise(q.pos(),9.,6),.60,.68),.8),(.16,.07,.03),.8)
    R=bpy.data.objects.new('no',None); b3d.S.collection.objects.link(R); R.location=(-1.575,-.022,2.86); R.rotation_euler=(0,.035,0)
    for o in(box('nb',(.46,.022,.36),(0,0,0),wh,.02),box('nf',(.43,.026,.33),(0,-.003,0),bl,.018)): o.parent=R
    cu=bpy.data.curves.new('n5','FONT'); cu.body=t; cu.font=bpy.data.fonts.load(FONT); cu.size=.40; cu.extrude=.0015; cu.align_x='CENTER'; cu.materials.append(wh); o=bpy.data.objects.new('n5',cu); b3d.S.collection.objects.link(o); bpy.context.view_layer.update()
    b=[Vector(v) for v in o.bound_box]; mx=(min(v.x for v in b)+max(v.x for v in b))/2; mz=(min(v.y for v in b)+max(v.y for v in b))/2; k=.205/max(1e-3,max(v.y for v in b)-min(v.y for v in b)); o.scale=(k,)*3; o.rotation_euler=(math.pi/2,0,0); o.location=(-mx*k,-.019,-mz*k); o.parent=R
    for sx in(-1,1): s=cyl('scr',.010,.012,(sx*.195,-.018,0),mat('scr',(.5,.5,.48),.35,1.),12,(math.pi/2,0,0)); s.parent=R
def stage_(loaded=False):
    def go():
        st=tc.set_(); sd.sides(st,build=False); im,sz=footprint(st['c']); patch(im,sz); number(); bpy.data.objects.remove(st.pop('ac')) if False else None
        for o in bpy.data.objects:                                 # his chair waits on the pavement edge, not by the door
            if 'monobloc' in o.name:                               # the model's origin is at the seat: measure its feet and stand them on the pavement (top at .14)
                o.location=(.95,-.95,0); o.rotation_euler=(0,0,.25); bpy.context.view_layer.update(); o.location.z=.14-min((o.matrix_world@v.co).z for v in o.data.vertices); print('CHAIR z',round(o.location.z,3))
        st['kids']=list(st['c'].root.children_recursive)
        if not loaded: [setattr(o,'hide_render',True) for o in st['kids']]
        return st
    return go
def lockcam(st): k=st['cam']; e=Vector((-.1,-13.4,3.05)); k.location=e; k.rotation_euler=(Vector((-.1,0,1.36))-e).to_track_quat('-Z','Y').to_euler(); k.data.lens=45.5
def wait(st,u,t): st['light'](st,.35+.1*u,t); lockcam(st)
def clock(st,u,t):
    """seven in the morning to four in the afternoon in six seconds"""
    st['light'](st,.5,t); lockcam(st); q=u*u*(3-2*u); az=math.radians(lerp(-72,66,q)); el=math.radians(24+44*math.sin(math.pi*min(1,.08+q*.86))); d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); s=st['sun']; hi=math.sin(el); s.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    s.data.energy=3.6+2.4*hi; s.data.color=lerp((1,.74,.48),(1,.96,.88),sm((el-.42)/.7)); st['lv'].location=Vector((lerp(2.3,-1.9,q),0,5.6))+d*7; st['lv'].hide_render=False
BOX=(736,1584,544,896)                                          # x0,x1,y0,y1 around the chair and everywhere its shadow falls
def clockc(st,u,t):
    """only the chair's part of the counting shot, to lay over frames already rendered"""
    clock(st,u,t); r=b3d.S.render; r.use_border=r.use_crop_to_border=True; r.border_min_x,r.border_max_x=BOX[0]/1920,BOX[1]/1920; r.border_min_y,r.border_max_y=1-BOX[3]/1080,1-BOX[2]/1080
def spot_(st,u,t): st['light'](st,.4,t); k=st['cam']; e=Vector((CX+.2,-7.6,5.6)); k.location=e; k.rotation_euler=(Vector((CX,CY+.25,0))-e).to_track_quat('-Z','Y').to_euler(); k.data.lens=44
def home(st,u,t): tc.back(st,u,t); lockcam(st)
SH={'wait':(4.,120,40,stage_(),wait),'clock':(6.,1,30,stage_(),clock),'clockc':(6.,1,30,stage_(),clockc),'spot':(3.,90,40,stage_(),spot_),'home':(4.2,1,34,stage_(True),home)}
if __name__=='__main__': main('pilot',{k:v for k,v in SH.items() if k!='clockc' or 'clockc' in ' '.join(sys.argv)},1920,1080)
