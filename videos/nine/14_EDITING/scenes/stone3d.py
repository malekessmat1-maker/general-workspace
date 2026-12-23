"""T3 'The distance': one stone, from a lorry's tyre to a bonnet. stone3d.py SET [first last] ; sets: stone, tyre, wide, near, micro. PNG with alpha where it flies."""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from covered3d import *; import b3d, os, time
O='/home/user/nine/raw/stone/'; os.makedirs(O,exist_ok=True); HD='derelict_highway_midday'
def begin(w,h,spp,alpha,bounces=6):
    s=reset(w,h,spp,thr=.06,bounces=bounces,trans=10); s.cycles.max_bounces=max(bounces,8); s.render.film_transparent=alpha; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA' if alpha else 'RGB'; s.render.resolution_percentage=int(os.environ.get('PCT','100')); return s
def shoot(n):
    p=O+n+'.png'
    if os.path.exists(p) and not os.environ.get('PCT'): return
    b3d.S.render.filepath=p; t=time.time(); bpy.ops.render.render(write_still=True); print('FR',n,'%.1fs'%(time.time()-t),flush=True)
def rock(size):
    o=poly('boulder_01',size); n=N(o.data.materials[0]); i=n.b.inputs['Base Color']; q=i.links[0].from_socket; w=n.n.new('ShaderNodeRGBToBW'); n.l.new(q,w.inputs[0]); n.l.new(n.mix(.55,q,w.outputs[0]),i); return o
def spin(o,k): o.rotation_euler=(.6+k*.31,.2+k*.17,k*.43)
HZ=os.environ.get('ASP')=='h'; Hn='h' if HZ else ''; which=sys.argv[1]; A=[int(x) for x in sys.argv[2:4]]; pick=lambda n: range(*(A if len(A)==2 else (0,n)))
if which=='stone':
    begin(900,900,40,True); o=rock(1.); world(s=.75,hdr=HD,rot=2.4); area('rim',(2.2,1.6,1.2),(0,0,0),1.2,60,(1,.86,.66)); camera((0,-5,.3),(0,0,0),105)
    for k in pick(28): spin(o,k); shoot('stone_%02d'%k)
elif which in('tyre','tstone'):                                     # the tread, close enough to touch: the stone is wedged in it
    q_=os.environ.get('Q'); ts=which=='tstone'; s=begin(*((608,342) if q_ else (1216,684)) if HZ else ((304,540) if q_ else (608,1080)),12 if q_ else 24,ts,4); s.render.use_motion_blur=True; s.render.motion_blur_shutter=.55; w=bpy.data.objects.new('ax',None); s.collection.objects.link(w)
    for x in(-.155,.155): o=poly('old_tyre',1.02,(x,0,0)); d=o.dimensions; thin=min(range(3),key=lambda i:d[i]); o.rotation_mode='XYZ'; o.rotation_euler={0:(0,0,0),1:(0,0,math.pi/2),2:(0,math.pi/2,0)}[thin]; o.parent=w
    st=rock(.088); st.parent=w; a0=math.radians(-77); R=.488; st.location=(.0,math.cos(a0)*-R,math.sin(a0)*R); st.rotation_euler=(.5,.8,.2)      # wedged between the twin tyres; behind a lorry driving off, the tread rolls up
    world(s=.9,hdr=HD,rot=2.4); w.location=(0,0,.505); cyl('drum',.24,.60,(0,0,.505),mat('drum',(.03,.028,.026),.7),48,(0,math.pi/2,0))
    am=mat('asphalt',(.10,.098,.095),.82); n=N(am); p=n.pos(); g=n.noise(p,95.,4.); g2=n.noise(p,2.5,3.); n.l.new(n.mix(n.ss(g,.42,.62),(.045,.044,.043),(.20,.19,.175)),n.b.inputs['Base Color']); n.bump(n.m('ADD',g,n.m('MULTIPLY',g2,.4)),.006,.9); plane('road',30,60,(0,0,0),m=am)
    area('sun',(1.6,-2.4,1.5),(0,-.4,.3),.5,95,(1,.90,.74)); area('fill',(-2.,-1.6,.5),(0,-.4,.3),1.6,16,(.62,.76,1.)); camera((.03,-1.30,.135),(.0,-.30,.205 if HZ else .235),52 if HZ else 42,f=4.,focus=(.01,-.46,.20))
    if ts:                                               # the stone alone on every frame, hidden where rubber covers it
        for o in bpy.data.objects:
            if o.type=='MESH' and o is not st: o.is_holdout=True
        s.cycles.samples=16
    else: st.visible_camera=False
    for k in (pick(107) if ts else pick(10)):
        a=-math.radians(6.5)*(k/106*9 if ts else k); w.rotation_euler=(a,0,0); w.keyframe_insert('rotation_euler',frame=1); w.rotation_euler=(a-(.02 if ts else .05),0,0); w.keyframe_insert('rotation_euler',frame=2); s.frame_set(1)
        if ts:
            from bpy_extras.object_utils import world_to_camera_view as wc
            bpy.context.view_layer.update(); p=wc(s,s.camera,st.matrix_world.translation); r=s.render; r.use_border=True; r.use_crop_to_border=False; bx,by=(.09,.16) if HZ else (.13,.075); r.border_min_x=max(0,p.x-bx); r.border_max_x=min(1,p.x+bx); r.border_min_y=max(0,p.y-by); r.border_max_y=min(1,p.y+by)
        shoot(('test_' if q_ else '')+(f'tstone{Hn}_%03d'%k if ts else f'tyre{Hn}_%02d'%k))
elif which in('wide','near'):
    ms=os.environ.get('MASK'); begin(540,960,8 if ms else 36,bool(ms)); nr=which=='near'; o=rock(.021); pm=mat('p',(.030,.037,.050),.34,.55,Coat_Weight=1.,Coat_Roughness=.012)
    if nr:                                                  # close enough to see the flakes in the paint
        n=N(pm); vo=n.n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=1900.; n.l.new(n.pos(),vo.inputs['Vector']); sp=n.ss(n.xyz(vo.outputs['Color'])[0],.72,.98); n.l.new(n.mix(sp,(.026,.033,.045),(.24,.28,.34)),n.b.inputs['Base Color'])
    pl=plane('hood',8,8,m=pm); pl=pl if pl is not None else bpy.data.objects['hood']; pl.visible_camera=not ms; world(s=.55,hdr=HD,rot=2.4,vis=False); area('sky',(0,2.2,1.6),(0,0,0),2.4,9,(.75,.86,1.),sy=.5)
    e=math.radians(17 if nr else 30); D=.9; fw=.088 if nr else .45; tz=.018 if nr else .10; camera((0,-D*math.cos(e),D*math.sin(e)+tz*.4),(0,0,tz),36*D/(fw*16/9),f=5.6 if nr else 8.,focus=(0,-.004,.008))
    HS=[.030,.018,.009,.0035,.0008,0.,.006,.020] if nr else [.30,.22,.14,.075,.03]
    zmin=lambda: min((o.matrix_world@v.co).z for v in o.data.vertices)
    for k in pick(len(HS)+1):
        if k==len(HS): o.hide_render=True
        else:
            o.hide_render=False; o.location=(0,0,0); spin(o,k*1.7+(3 if nr else 0)); bpy.context.view_layer.update(); z=zmin(); h=HS[k]; up=1 if (nr and k>5) else -1; o.location=(up*h*.55,-up*h*.20*(-1),h-z)
        shoot(f'{which}{"m" if ms else ""}_{k:02d}')
elif which=='micro':                                    # 1 unit = 1 mm
    begin(*(1216,684) if HZ else (608,1080),40,False,8); T=.27
    fm=mat('metal',(.022,.075,.150),.34,.75); n=N(fm); vo=n.n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=34.; n.l.new(n.pos(),vo.inputs['Vector']); sp=n.ss(n.xyz(vo.outputs['Color'])[0],.80,.97); n.l.new(n.mix(sp,(.020,.070,.140),(.42,.62,.85)),n.b.inputs['Base Color']); n.l.new(n.m('ADD',.18,n.m('MULTIPLY',vo.outputs['Distance'],.5)),n.b.inputs['Roughness'])
    box('base',(16,6,.16),(0,3,-.105),fm,.004); box('primer',(16,6,.14),(0,3,-.26),mat('pr',(.20,.205,.21),.8),.004); box('steel',(16,6,2.4),(0,3,-1.535),mat('st',(.42,.43,.45),.36,1.),.006)
    gm=bpy.data.materials.new('film'); gm.use_nodes=True; b=bsdf(gm); b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.02; b.inputs['IOR'].default_value=1.34; b.inputs['Base Color'].default_value=(.97,.985,1.,1)
    nx,ny=240,60; xs=np.linspace(-8,8,nx); ys=np.linspace(0,6,ny)
    def film(dp):
        o=bpy.data.objects.get('film'); X,Y=np.meshgrid(xs,ys); r2=X**2+(Y-.55)**2; Z=T-dp*np.exp(-r2/.30)+dp*.22*np.exp(-((np.sqrt(r2)-1.05)/.35)**2)*(1 if dp>0 else 0)
        V=[(x,y,z) for x,y,z in zip(X.ravel(),Y.ravel(),Z.ravel())]+[(x,y,.0015) for x,y in zip(X.ravel(),Y.ravel())]; q=nx*ny; F_=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]; F_+=[(q+a,q+d,q+c,q+b_) for a,b_,c,d in F_[:]]; F_+=[(i+1,i,q+i,q+i+1) for i in range(nx-1)]+[((ny-1)*nx+i,(ny-1)*nx+i+1,q+(ny-1)*nx+i+1,q+(ny-1)*nx+i) for i in range(nx-1)]+[((j)*nx,(j+1)*nx,q+(j+1)*nx,q+j*nx) for j in range(ny-1)]+[((j+1)*nx+nx-1,j*nx+nx-1,q+j*nx+nx-1,q+(j+1)*nx+nx-1) for j in range(ny-1)]
        if o: bpy.data.objects.remove(o)
        me=bpy.data.meshes.new('film'); me.from_pydata(V,[],F_); me.update(); obj('film',me,gm); [setattr(p,'use_smooth',i<(nx-1)*(ny-1)) for i,p in enumerate(me.polygons)]; seethrough(gm) if 'st' not in gm else None; gm['st']=1
    def seethrough(m):
        t=m.node_tree; o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); s=o.inputs[0].links[0].from_socket; lp=t.nodes.new('ShaderNodeLightPath'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Shadow Ray'],mx.inputs[0]); t.links.new(s,mx.inputs[1]); t.links.new(tr.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
    import mathutils; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7,radius=1); ro=last('rock',None,True); nn=mathutils.noise
    for v in ro.data.vertices:
        c=v.co.normalized(); k=1+.16*nn.noise(c*1.6+Vector((3,1,2)))+.055*nn.noise(c*5.)+.020*nn.noise(c*15.)+.008*nn.noise(c*40.); w=nn.voronoi(c*2.6)[0]; k-=.10*(w[1]-w[0]<.08); v.co=Vector((c.x*4.6,c.y*4.0,c.z*3.7))*k
    rm=mat('rock',(.30,.26,.22),.85); n=N(rm); p=n.pos(); g=n.noise(p,2.2,8.); g2=n.noise(p,14.,4.); cr=n.ss(n.noise(p,9.,3.),.60,.70); n.l.new(n.mix(cr,n.mix(n.ss(g,.35,.65),(.14,.125,.11),(.40,.35,.29)),(.72,.69,.64)),n.b.inputs['Base Color']); n.bump(n.m('ADD',g2,n.m('MULTIPLY',g,1.5)),.12,.8); ro.data.materials.append(rm); ro.rotation_euler=(.2,.35,.4); bpy.context.view_layer.update()
    zb=min(((ro.matrix_world@v.co).z,(ro.matrix_world@v.co).x,(ro.matrix_world@v.co).y) for v in ro.data.vertices)
    world(s=.9,hdr=HD,rot=2.4,vis=False); bg=plane('bg',60,40,(0,26,6),(math.pi/2,0,0),mat('bg',(0,0,0),1.,Emission_Color=(.30,.42,.58,1),Emission_Strength=.55)); area('k',(-6,-7,7),(0,.4,.3),4,1500,(1,.93,.82)); area('r',(7,5,3.2),(0,.5,.3),3,900,(.65,.80,1.)); fw=4.4; camera((0,-26,2.6),(0,.4,.62),36*26/(6.4 if HZ else fw*16/9),f=.9,focus=(0,.05,.2)); bpy.context.scene.camera.data.clip_end=200
    #      gap   dimple
    ST=[(1.55,0),(.80,0),(.32,0),(.06,0),(0,.035),(0,.075),(.0,.055),(.45,.03),(1.5,.012),(9,0)]
    for k in pick(len(ST)): g_,dp=ST[k]; film(dp); ro.location=(-zb[1]+(.25*g_ if k>6 else -.18*g_),.55-zb[2],T-dp+g_-zb[0]); shoot(f'micro{Hn}_%02d'%k)
