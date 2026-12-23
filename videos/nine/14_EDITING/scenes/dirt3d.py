"""S2 'Dirt': through the owner's eyes. A mark on the door. Please let it be dirt."""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); import b3d; from b3d import *; import numpy as np
b3d.OUT='/home/user/nine/raw/'; T=R4+'tex/'; DUR=26.
def build():
    st={}; e,ms=car('concept',length=4.4); p=dress(ms,(.36,.010,.012),rough=.18)
    hit,nor=raycast(None,(3,.12,.66),(-1,0,0)); st['h'],st['n']=hit.copy(),nor.copy(); hx=tuple(hit)
    n=N(p); pos=n.vm('SUBTRACT',n.pos(),hx); x=n.xyz(pos); wob=n.m('MULTIPLY',n.m('SUBTRACT',n.noise(pos,16.,3),.5),.016)
    y=x[1]; z=n.m('ADD',n.m('ADD',x[2],wob),n.m('MULTIPLY',y,-.34)); heal=n.val(0.); st['heal']=heal
    def line(dz,y0,y1,w,k):
        d=n.m('ABSOLUTE',n.m('SUBTRACT',z,dz)); taper=n.m('MULTIPLY',n.ss(y,y0,y0+.022),n.ss(y,y1,y1-.03)); g=n.ss(n.noise(n.vm('MULTIPLY',pos,(1,55,220)),1.,3),.34,.60); return n.m('MULTIPLY',n.m('MULTIPLY',n.ss(d,w,w*.25),taper),n.m('MULTIPLY',g,k))
    m=line(0.,-.050,.052,.0013,.85)
    for a in((.0045,-.030,.044,.0006,.65),(-.0050,-.040,.020,.0005,.5),(.0080,-.012,.038,.0006,.45),(-.0085,-.006,.050,.0006,.4)): m=n.m('MAXIMUM',m,line(*a))
    smear=n.m('MULTIPLY',n.m('MULTIPLY',n.ss(n.m('ABSOLUTE',z),.013,.002),n.m('MULTIPLY',n.ss(y,-.055,-.01),n.ss(y,.06,.02))),n.m('MULTIPLY',n.ss(n.noise(pos,120.,4),.45,.7),.22)); m=n.m('MAXIMUM',m,smear)
    left=n.ss(heal,n.m('ADD',.25,n.m('MULTIPLY',n.noise(pos,40.,2),.6)),n.m('ADD',.05,n.m('MULTIPLY',n.noise(pos,40.,2),.6))); m=n.m('MULTIPLY',m,left,clamp=True)
    fog=n.val(0.); wipe=n.val(-1.); st['fog'],st['wipe']=fog,wipe; r=n.vm('LENGTH',n.vm('MULTIPLY',pos,(1,.82,1))); f=n.m('MULTIPLY',n.ss(r,n.m('ADD',.028,n.m('MULTIPLY',fog,.055)),n.m('MULTIPLY',fog,.010)),fog); f=n.m('MULTIPLY',f,n.ss(n.noise(pos,260.,2),.2,.45,.72,1.)); f=n.m('MULTIPLY',f,n.ss(y,n.m('SUBTRACT',wipe,.008),n.m('ADD',wipe,.012)))
    n.over(n.m('MULTIPLY',f,.62),(.52,.50,.50),.75,0.,coat=.0); n.over(m,(.62,.60,.55),.85,0.,coat=.05)
    # the tissue: a crumpled paper pad
    import mathutils; Y=imgmat('towel',T+'hessian_230/Diffuse.jpg',.95,box=True,scale=9) if os.path.exists(T+'hessian_230') else mat('towel',(.80,.50,.03),.95); bsdf(Y).inputs['Base Color'].links and Y.node_tree.links.remove(bsdf(Y).inputs['Base Color'].links[0]); bsdf(Y).inputs['Base Color'].default_value=(.82,.50,.035,1); bump(Y,1100,.6,.0010)
    t=box('towel',(.016,.095,.078),(0,0,0),Y); bpy.context.view_layer.objects.active=t; q=t.modifiers.new('s','SUBSURF'); q.subdivision_type='SIMPLE'; q.levels=q.render_levels=6; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(t.evaluated_get(dg)); t.modifiers.clear(); t.data=me
    for v in me.vertices:
        c=v.co.copy(); nn=mathutils.noise.noise; e=max(abs(c.y)/.0475,abs(c.z)/.039); v.co=Vector((c.x*(1-.35*e**6)+.010*nn(Vector((3,c.y*22,c.z*16)))+.004*nn(Vector((9,c.y*70,c.z*48)))+(.004*math.sin(c.z*160) if c.x>0 else 0),c.y*(1-.06*e**4)+.006*nn(Vector((c.z*30,1,2))),c.z*(1-.06*e**4)+.006*nn(Vector((c.y*30,5,2)))))
    me.shade_smooth(); st['t']=t
    st['bg']=world(hdr='urban_street_01',s=1.1,rot=1.2); st['key']=area('sky',(2.8,-.9,2.6),hx,1.6,48,(.82,.90,1),sy=.5); st['torch']=spot('torch',(1.4,.1,.8),hx,0,34,.45,.004,(.93,.97,1)); d=bpy.data.lights.new('sun','SUN'); d.angle=.03; d.color=(1,.76,.46); s=bpy.data.objects.new('sun',d); b3d.S.collection.objects.link(s); st['sun']=s; plane('ground',30,30,m=imgmat('road',T+'asphalt_02/Diffuse.jpg',box=True,scale=.4,rgh=T+'asphalt_02/Rough.jpg')); st['cam']=camera((2.6,-.2,1.5),hx,35,f=3.2); return st
#    time, distance out from the door, along the car, height above the mark, look offset (y,z), roll, lens
K=[(0,1.25,-.62,.62,.10,-.02,.02,30),(1.3,1.02,-.40,.46,.02,.0,.03,31),(2.2,.62,-.17,.23,.0,.0,.05,33),(4.4,.50,-.10,.16,.0,.0,-.02,34),(5.4,.33,.12,.07,.0,.0,-.12,36),(7.3,.31,.13,.06,.0,.0,-.10,36),(8.2,.27,.02,.045,.0,.0,.02,38),(12.,.28,.015,.05,.0,.0,.03,38),(13.,.24,-.10,.03,.0,.0,.14,40),(16.2,.235,-.09,.03,.0,.0,.12,40),(17.4,.31,-.03,.07,.0,.0,.02,38),(21.6,.30,.0,.06,.0,.0,.0,38),(23.6,.95,-.42,.40,.0,.02,.0,33),(26.,1.45,-.75,.55,.0,.03,.0,31)]
def cr(t):
    i=max(1,min(len(K)-3,sum(k[0]<=t for k in K)-1)) if t>=K[1][0] else 0
    a,b=K[i],K[i+1]; q=sm((t-a[0])/(b[0]-a[0])); return [lerp(x,y,q) for x,y in zip(a[1:],b[1:])]
def pose(st,u,t):
    h=st['h']; o,y,z,ly,lz,ro,le=cr(t); j=(.35+min(1,o))*.006; br=math.sin(t*1.9)*.0016
    look(st['cam'],(h.x+o,h.y+y+j*math.sin(t*2.3+1),h.z+z+j*math.sin(t*3.1)+br),(h.x,h.y+ly+j*.6*math.sin(t*1.7),h.z+lz+j*.5*math.sin(t*2.6+2)),lens=le,roll=ro+.006*math.sin(t*1.3))
    fg=max(sm((t-8.5)/.7),0)*(1-.30*sm((t-10.3)/2.)); st['fog'].default_value=fg*(1-sm((t-14.)/1.)); w=(t-9.9)/1.5
    # three strokes of the tissue; the first one clears the fog
    s=lerp(-.13,.13,sm(w)) if w<1 else (.13-.26*sm((t-11.4)/.35) if t<11.8 else -.13+.30*sm((t-11.8)/.5)); st['wipe'].default_value=-1 if t<9.9 else min(1,s) if w<1 else 1.
    T_=st['t']; T_.hide_render=not(9.75<t<12.35); T_.location=(h.x+.014,h.y+s-.012,h.z+.004+.012*math.sin(s*20)); T_.rotation_euler=(.25*math.sin(s*6)+.15,.1,.12*math.sin(s*9))
    q=sm((t-12.6)/.2)*(1-sm((t-16.3)/.3)); st['torch'].data.energy=7*q; st['torch'].location=(h.x+.34,h.y-.16+.24*sm((t-13)/3),h.z+.10+.05*math.sin(t*1.4)); aim(st['torch'],tuple(h))
    g=sm((t-16.6)/1.8); st['sun'].data.energy=4.6*g; d=Vector((1.0,-.75+.35*g,.62+.12*g)); st['sun'].rotation_euler=d.to_track_quat('Z','Y').to_euler(); st['bg'].inputs[1].default_value=1.1+.3*g-.85*q; st['key'].data.energy=48*(1-.8*q); st['heal'].default_value=1.0*sm((t-18.0)/2.6); b3d.S.view_settings.exposure=-.25*q
SH={'pov':(DUR,5,26,build,pose)}
if __name__=='__main__': main('dirt',SH,810,1440)
