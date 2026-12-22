"""THE TOY: the car you never let anyone touch, then the same rule at full size."""
from b3d import *
P=R4+'tex/print/'
def pack(k,art,car_len,h_card,w_card,at=(0,0)):
    """backing card + clear blister, all sizes in units of k"""
    root=bpy.data.objects.new('pack',None); bpy.context.scene.collection.objects.link(root); bx=bpy.data.objects.new('blister',None); bpy.context.scene.collection.objects.link(bx); cd=bpy.data.objects.new('card',None); bpy.context.scene.collection.objects.link(cd); bx.parent=root; cd.parent=root
    W,H=w_card*k,h_card*k; c=box('board',(W,.012*k,H),(0,0,H/2),mat('board',(.55,.45,.36),.8),.004*k); c.parent=cd; a=plane('art',W*.995,H*.995,(0,-.0065*k,H/2),(math.pi/2,0,0),imgmat('art',P+art,.34,Coat_Weight=.5,Coat_Roughness=.12)); a.parent=cd
    m=clear(k=2.1); w,d,h=car_len*1.13*k,car_len*.50*k,car_len*.44*k; b=box('bubble',(w,d,h),(0,-d/2-.008*k,h/2+.004*k),m,.05*k,seg=8); b.parent=bx; f=box('flange',(w+.09*k,.004*k,h+.07*k),(0,-.010*k,h/2+.03*k),m,.0015*k); f.parent=bx; b.visible_shadow=False; f.visible_shadow=False
    return root,bx,cd,d
def toyset():
    world((.05,.045,.04),1.); t=R4+'tex/dark_wood/'; w=imgmat('wood',t+'Diffuse.jpg',.4,scale=.5,nor=t+'nor_gl.jpg',box=True); box('shelf',(9,1.7,.10),(0,.35,-.05),w,.01); bk=plane('wall',12,6,(0,1.2,2.),(math.pi/2,0,0),mat('wall',(.10,.055,.035),.9))
    r,b,c,d=pack(1,'card_toy.png',1.,1.0,1.5); e,ms=car('toy',length=.96); e.rotation_euler[2]=math.radians(90); e.location=(0,-d/2,.03); r.rotation_euler=(0,0,0)
    for i,(x,s,col) in enumerate([(-1.75,.8,(.05,.10,.16)),(-2.02,.95,(.35,.25,.12)),(1.72,.9,(.16,.05,.05)),(1.98,.72,(.08,.13,.09)),(2.25,1.0,(.30,.28,.24))]): box('book',(.22,.62,s),(x,.32,s/2),mat('b',col,.7),.012)
    area('key',(-1.9,-2.6,2.6),(0,0,.5),.9,120,(1,.82,.60)); area('fill',(2.4,-2.6,1.2),(0,0,.4),1.4,22,(.65,.78,1.)); area('strip',(.2,-1.6,2.2),(0,-.2,.2),2.2,16,sy=.10); return dict(c=camera((0,-4,.7),(0,0,.5),55,5.6))
def pa(s,u,t): a=-.34+.28*u; look(s['c'],(math.sin(a)*(4.4-.7*u),-math.cos(a)*(4.4-.7*u),.92),(0,-.05,.40),(0,-.42,.3))
def pb(s,u,t): x=-.62+.55*u; look(s['c'],(x-.30,-1.75,.34),(x+.10,-.25,.13),(x+.12,-.46,.18),lens=58)
G=(.012,.105,.035)
def realset(film=False,packed=True):
    lights(); stage(rough=.22,r0=5,r1=12); e,ms=car('concept'); dress(ms,G,(.010,.012,.011)); e.rotation_euler[2]=math.radians(90); r=b=cd=None
    if packed: r,b,cd,d=pack(4.6,'card_real.png',1.,1.0,1.5); r.location=(0,d/2,0); bsdf(bpy.data.materials['art']).inputs['Coat Weight'].default_value=.15; area('card',(0,-6,5.5),(0,1,2.8),4,420,(1,.93,.84),sy=1.5)
    F=filmfront(ms,(1,.97,.9),2.6,axis=0) if film else None; area('front',(-1.5,-7,3.2),(0,0,.5),7,520 if film else 260,(1,.93,.84),sy=.8); return dict(c=camera((0,-14,2),(0,0,1.8),50,8),b=b,cd=cd,e=e,F=F)
def pc(s,u,t): k=sm(u); a=-.62+.50*k; r=6.0+9.2*k; look(s['c'],(math.sin(a)*r,-math.cos(a)*r,1.1+1.5*k),(0,.1,.55+1.15*k),(0,-1.0,.7),lens=48)
def pd(s,u,t):
    k=sm((u-.06)/.62); s['b'].location=(0,-.4*k,5.6*k*k); s['b'].rotation_euler=(-.35*k,0,.12*k); q=max(0,min(1,(u-.30)/.42)); th=math.radians(88)*q**2.4; th+=math.radians(2.5)*math.sin((u-.72)*70)*math.exp(-(u-.72)*22) if u>.72 else 0; s['cd'].rotation_euler[0]=-th; a=-.20-.16*u; r=14.6-4.2*sm(u); look(s['c'],(math.sin(a)*r,-math.cos(a)*r,2.4-.9*sm(u)),(0,.1,1.80-1.25*sm(u)),(0,-1.,.7),lens=48)
def pe(s,u,t):
    a=-.52+.34*u; look(s['c'],(math.sin(a)*7.0,-math.cos(a)*7.0,1.35),(0,0,.38),(-.6,-.9,.6),lens=50)
    for f in s['F']: setv(f,-2.6+5.4*sm((u-.12)/.74))
SH=dict(a=(4.4,4,12,toyset,pa),b=(3.8,4,12,toyset,pb),c=(4.8,3,9,realset,pc),d=(3.6,2,8,realset,pd),e=(5.0,3,9,lambda:realset(True,False),pe))
if __name__=='__main__': main('toy',SH)
