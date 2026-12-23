"""T1 the reveal: a simulated cover on, and off, a photographed Land Cruiser. Only cloth and garage are 3D; the car is a photo standing in the middle of the cloth."""
import sys; sys.argv=[sys.argv[0]]+sys.argv[1:]; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from covered3d import *; import b3d, json; BOX=json.load(open('/home/user/nine/cars/box.json'))
L=4.95; IM='/home/user/nine/cars/lc_clean.png'
def garage():
    st={}; fl=tx('dirty_concrete',.30); n=N(fl); r=n.b.inputs['Roughness'].links[0].from_socket; n.l.new(n.m('MULTIPLY',r,.6),n.b.inputs['Roughness']); plane('fl',30,30,m=fl)
    w=plane('w',24,14,(3.0,0,7),(math.pi/2,0,-math.pi/2),tx('beige_wall_001',.35)); box('kerb',(.25,16,.16),(2.85,0,.08),mat('kerb',(.35,.33,.30),.85),.01)
    hh,ww,x0,x1,_,y1=BOX['lc']; k=L/(x1-x0); cy=-((ww/2)-(x1+x0)/2)*k; cz=(y1-hh/2)*k
    m=bpy.data.materials.new('photo'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); e=t.nodes.new('ShaderNodeEmission'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(IM); i.interpolation='Cubic'
    t.links.new(i.outputs[0],e.inputs[0]); t.links.new(i.outputs[1],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0]); st['em']=e.inputs[1]
    p=plane('car',ww*k,hh*k,(0,cy,cz),(math.pi/2,0,-math.pi/2),m); p.visible_shadow=False; p.visible_diffuse=False; p.visible_glossy=False; st['car']=p
    Z=np.load(SIM+'h_lc.npz'); h=Z['h'][::4,::4]; d=float(Z['d'])*4; V=[]; F=[]; ny,nx=h.shape
    for j in range(ny):
        for q in range(nx): V.append((float(Z['x0'])+q*d,float(Z['y0'])+j*d,max(.0,h[j,q])))
    for j in range(ny-1):
        for q in range(nx-1):
            if h[j:j+2,q:q+2].max()>0: F.append((j*nx+q,j*nx+q+1,(j+1)*nx+q+1,(j+1)*nx+q))
    V=[(x*.45+.46,y*.985,max(.30,z*.955)) for x,y,z in V]; me=bpy.data.meshes.new('ghost'); me.from_pydata(V,[],F); g=obj('ghost',me,mat('g',(.5,.5,.5),.6)); g.visible_camera=False; g.visible_glossy=False; g.visible_diffuse=False; st['ghost']=g        # throws the car's shadow, is never seen; it floats at sill height, the wheels touch down
    for px in(341,1160):
        o=cyl('tyre',.385,.30,(.17,-((px*ww/1400)-(x1+x0)/2)*k,.385),mat('g',(.5,.5,.5),.6),40,(0,math.pi/2,0)); o.visible_camera=False; o.visible_glossy=False; o.visible_diffuse=False
    cm=mat('cover',(.36,.38,.41),.62,Sheen_Weight=.25); n=N(cm); n.bump(n.m('ADD',n.noise(n.pos(),500.,2),n.m('MULTIPLY',n.noise(n.pos(),9.,4),2.)),.006,.45); st['o'],st['P']=cloth('lc',cm)
    world((.020,.026,.042),1.); st['bulb']=spot('bulb',(-1.2,-.4,4.3),(-.2,0,0),420,120,.8,.10,(1,.70,.40)).data
    st['L']=[(area('top',(-.6,0,4.6),(0,0,0),5.0,1,(1,.96,.89),sy=1.2).data,165),(area('side',(-6.,-3.2,2.6),(0,-.4,.8),2.0,1,(1,.90,.76),sy=2.4).data,150)]; st['cam']=camera((-13,0,1.35),(0,0,1.0),62); st['cam'].data.shift_y=.16; return st
def light(st,k): [setattr(l,'energy',e*k) for l,e in st['L']]; st['bulb'].energy=420*(1-.8*k); st['em'].default_value=.10+.98*k
def pcover(st,u,t): frame(st['o'],st['P'],0); light(st,0); look(st['cam'],(-13.2+.5*u,.30,1.35),(0,.30,1.35),lens=66)
def ppull(st,u,t):
    f=(t-.5)*30; P=st['P']; frame(st['o'],P,max(0,f)); st['o'].hide_render=f>len(P)+3; light(st,sm((t-.7)/1.5)); q=sm((t-.2)/2.9); b=sm((t-1.55)/1.45); y=.30-.62*q+.30*b; st['cam'].data.shift_y=.16-.028*b; look(st['cam'],(-12.7,y,1.35),(0,y,1.35),lens=66-17.5*b)      # as the cover goes, the camera steps back to look at all of it
SH={'pull':(3.1,3,30,garage,ppull),'pullx':(3.1,1,30,garage,ppull),'cover':(4.6,46,30,garage,pcover)}
if __name__=='__main__': main('covered',SH,810,1440)
