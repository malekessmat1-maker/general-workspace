"""THE KING: a chess board where your car stands on the king's square."""
from b3d import *
import numpy as np
def pc_(kind,m,s=1.):
    """staunton pieces, turned on a lathe; square = 1"""
    A=lambda r,z,ry,a0,a1,n=16:[(max(0,r*math.cos(math.radians(a0+(a1-a0)*i/n))),z+ry*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]     # a turned ball
    B=lambda z,r,h:[(r-h*.5,z-h/2)]+[(r-h*.5+h*.5*math.cos(math.radians(q)),z+h/2*math.sin(math.radians(q))) for q in range(-80,81,20)]+[(r-h*.5,z+h/2)]        # a bead
    foot=[(0,0),(.33,0)]+B(.05,.37,.10)+[(.325,.11)]+B(.145,.335,.06)+[(.30,.18)]
    P=dict(pawn=foot+spline([(.27,.20),(.17,.32),(.118,.48),(.108,.60)],24)+B(.635,.205,.05)+[(.115,.67)]+A(.185,.815,.185,-52,90),
     rook=foot+spline([(.28,.20),(.205,.34),(.175,.55),(.185,.76)],24)+B(.80,.25,.05)+[(.255,.83),(.265,1.06),(.255,1.07),(.20,1.07),(.19,1.06),(.19,.98),(0,.98)],
     bishop=foot+spline([(.28,.20),(.18,.36),(.115,.62),(.108,.84)],24)+B(.875,.215,.05)+[(.12,.91)]+A(.172,1.10,.235,-52,78)+A(.045,1.375,.045,-60,90,10),
     queen=foot+spline([(.29,.20),(.20,.38),(.13,.74),(.12,1.04)],24)+B(1.075,.235,.05)+B(1.125,.185,.04)+spline([(.13,1.15),(.145,1.26),(.19,1.38),(.255,1.475)],18)+[(.235,1.48)]+spline([(.21,1.47),(.13,1.52),(.05,1.555)],10)+A(.055,1.60,.055,-60,90,10))[kind]
    o=lathe(kind,P,m,96); o.data.transform(Matrix.Scale(s,4)); o.data.set_sharp_from_angle(angle=.9)
    if kind=='queen':
        L=[]
        for i in range(9): a=i*2*math.pi/9; bpy.ops.mesh.primitive_uv_sphere_add(radius=.038,segments=16,ring_count=8,location=(.232*math.cos(a),.232*math.sin(a),1.475)); L.append(last('pearl',m,True))
        for q in bpy.context.scene.objects: q.select_set(False)
        for q in L+[o]: q.select_set(True)
        bpy.context.view_layer.objects.active=o; bpy.ops.object.join()
    return o
def sq(f,r): return (f-3.5,r-3.5)          # file 0-7, rank 0-7
K=sq(4,0)
def board():
    world((.03,.032,.04),1.); m=mat('squares',(1,1,1),.12,0,Coat_Weight=.6,Coat_Roughness=.03); n=N(m); p=n.xyz(n.pos()); c=n.m('PINGPONG',n.m('ADD',n.m('FLOOR',n.m('ADD',p[0],100.)),n.m('FLOOR',n.m('ADD',p[1],100.))),1.); w=n.noise(n.vm('MULTIPLY',n.pos(),(1.2,9,1)),2.,5); n.l.new(n.mix(c,n.mix(w,(.62,.52,.38),(.76,.68,.54)),n.mix(w,(.010,.009,.010),(.030,.022,.020))),n.b.inputs['Base Color']); plane('board',8,8,(0,0,0),m=m)
    w=mat('rim',(.03,.012,.008),.2,0,Coat_Weight=.6); [box('r',(9,.5,.3),(0,y,-.13),w,.03) for y in(-4.25,4.25)]; [box('r',(.5,8,.3),(x,0,-.13),w,.03) for x in(-4.25,4.25)]
    st=stage((.012,.012,.014),.3,6,13); st.location.z=-.3
    iv=mat('ivory',(.78,.70,.56),.22,0,Coat_Weight=.4); bl=mat('ebony',(.010,.010,.012),.16,0,Coat_Weight=.8,Coat_Roughness=.03); PC={}
    for f,k in enumerate(['rook',None,'bishop',None,None,None,None,'rook']):
        if k: o=pc_(k,iv); o.location=(*sq(f,0),0)
    src=pc_('pawn',iv); src.location=(*sq(0,1),0)
    for f in (1,2,3,7): obj('wp',src.data,loc=(*sq(f,1),0))
    bp=pc_('pawn',bl)
    for i,(f,r) in enumerate([(3,4),(4,3),(5,4),(6,5),(1,6),(0,6),(2,5)]): PC[f'p{i}']=(bp if i==0 else obj('bp',bp.data)); PC[f'p{i}'].location=(*sq(f,r),0)
    for k,f,r in(('rook',0,7),('rook',7,7),('bishop',2,7),('bishop',5,7),('queen',7,3)): o=pc_(k,bl); o.location=(*sq(f,r),0); PC[k+str(f)]=o
    e,ms=car('concept',length=1.52); dress(ms,(.42,.012,.020),(.012,.012,.014),.22); e.location=(*K,0); e.rotation_euler[2]=math.radians(180)
    F=[]
    for m in paints(ms):
        n=N(m); d=n.vm('DISTANCE',n.pos(),(K[0]+.42,K[1]+.42,.25)); r=n.val(-1.); g=n.val(0.); F.append((r,g)); n.over(n.ss(n.m('ABSOLUTE',n.m('SUBTRACT',d,r)),.05,.01),(1,.9,.7),.3,0.,emit=(1,.86,.62),es=g)
    area('key',(-5,-4,6),(0,-1,0),1.6,900,(1,.86,.70)); area('rim',(5,5,4),(0,0,.5),1.2,900,(.55,.72,1.),sy=5); area('top',(0,-3,5),(0,-3.4,0),4,260,sy=.6); return dict(c=camera((0,-9,3),(0,-3,.3),55,8),P=PC,F=F)
def pa(s,u,t):
    for o in s['P'].values(): o.hide_render=True      # the camera passes where they stand
    a=2.70+.42*u; r=4.2-.5*u; look(s['c'],(K[0]+math.sin(a)*r,K[1]-math.cos(a)*r,1.35-.15*u),(K[0],K[1]+.10,.22),(K[0],K[1]+.6,.3),lens=60)
MV=[('p1',(4,3),(4,2),.35),('p0',(3,4),(3,3),1.15),('bishop2',(2,7),(6,3),1.95),('rook7',(7,7),(7,4),2.85),('p2',(5,4),(5,3),3.55)]
def pieces(s,t):
    for k,a,b,h in MV: u=sm((t-h)/.42); o=s['P'][k]; x=lerp(sq(*a),sq(*b),u); o.location=(*x,.10*math.sin(math.pi*u) if 0<u<1 else 0)
def pb(s,u,t): pieces(s,t); look(s['c'],(K[0]-1.15+.35*u,K[1]-2.35+.25*u,1.05),(K[0]+.15,K[1]+3.2,.28),(K[0],K[1]+2.4,.4),lens=36)
Q0=sq(7,3); QH=(K[0]+.66,K[1]+.66)
def pcq(s,u,t): pieces(s,99); k=sm((u-.08)/.80); q=lerp(Q0,QH,k); s['P']['queen7'].location=(*q,0); look(s['c'],(K[0]-1.75-.1*u,K[1]-1.05,.78),(K[0]+.75,K[1]+.60,.50),lerp((*q,.6),(*q,.7),0),lens=44)
def pd(s,u,t):
    pieces(s,99); q=s['P']['queen7']; T=.30; d=Vector((1,1,0)).normalized(); k=t-T; b=(-.08*sm(t/T)) if k<0 else -.08+.26*(1-math.exp(-k*6)); x=Vector((*QH,0))+d*b; th=0
    if k>0: th=min(1.44,.10*math.exp(-k*1.5)*math.sin(k*13)+.13*k**2.6) if k<2.6 else 1.44; th=th if th<1.44 else 1.44-.0
    piv=x+d*.36; q.rotation_mode='QUATERNION'; ax=Vector((-d.y,d.x,0)); 
    if th>0: R_=Matrix.Rotation(th,4,ax); q.matrix_world=Matrix.Translation(piv)@R_@Matrix.Translation(-d*.36)
    else: q.matrix_world=Matrix.Translation(x)
    for r,g in s['F']: setv(r,max(-1,k*2.6)); setv(g,5*math.exp(-max(0,k)*2.2) if k>0 else 0)
    look(s['c'],(K[0]-1.95+.15*u,K[1]-1.75,1.12),(K[0]+.62,K[1]+.52,.42),(K[0]+.3,K[1]+.4,.4),lens=44)
def be():
    s=board(); pieces(s,99); d=Vector((1,1,0)).normalized(); R=np.random.default_rng(5); q=s['P']['queen7']; D=[('p1',.4),('p0',2.4),('p2',1.2),('bishop2',.2)]
    for i,(k,a) in enumerate([('queen7',math.pi/4)]+D):
        o=s['P'][k]; v=Vector((math.cos(a),math.sin(a),0)); l=o.location.copy() if k!='queen7' else Vector((*QH,0)); r=.36; o.rotation_mode='QUATERNION'; o.matrix_world=Matrix.Translation(l+v*(r+.18))@Matrix.Rotation(1.42,4,Vector((-v.y,v.x,0)))@Matrix.Translation(-v*r)
    return s
def pe(s,u,t): a=3.62-.30*u; r=3.7+.9*sm(u); look(s['c'],(K[0]+math.sin(a)*r,K[1]-math.cos(a)*r,1.0+.55*sm(u)),(K[0]+.22,K[1]+.25,.10),(K[0],K[1]+.5,.3),lens=50)
SH=dict(a=(4.0,4,12,board,pa),b=(4.6,2,8,board,pb),c=(3.0,2,8,board,pcq),d=(3.8,2,8,board,pd),e=(4.4,4,10,be,pe))
if __name__=='__main__': main('king',SH)
