"""the bonnet for the TAKAI moment: clean, even, glossy paint, the ribbon lying on the metal, so the only thing that can read as a scratch is the mark itself.
  bon:0 in the shade of the building across the street   bon:1 the same with the sun on it   bon:2 where every pixel is in the street (a colour ramp along the sun's edge), so the shade line can cross it as it would
  pilot_bonnet.py extra bon:0-2"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from pilot_plates import *; import pilot_plates as pp
def clean(c):
    m=next(x for o in c.root.children_recursive if o.type=='MESH' and 'Primary' in o.name for x in o.data.materials if x and x.name.startswith('Primary')); 
    for m in {sl.material for o in c.root.children_recursive if o.type=='MESH' for sl in o.material_slots if sl.material and sl.material.name.split('.')[0].startswith('Primary')}:
        n=m.node_tree; out=next(x for x in n.nodes if x.type=='OUTPUT_MATERIAL'); b=n.nodes.new('ShaderNodeBsdfPrincipled'); col=(.012,.085,.095)
        for k,v in(('Base Color',(*col,1)),('Metallic',.35),('Roughness',.34),('Coat Weight',1.),('Coat Roughness',.035),('Coat IOR',1.52)): b.inputs[k].default_value=v
        n.links.new(b.outputs[0],out.inputs[0]); print('PAINT',m.name)
def flat(c):
    """the ribbon follows the metal: every point dropped to the bodywork under it"""
    from mathutils.bvhtree import BVHTree; bpy.context.view_layer.update(); B=c.body.matrix_world.inverted(); V=[];F=[]
    for o in c.body.children_recursive:
        if o.type=='MESH' and 'Primary' in o.name:
            M=B@o.matrix_world; k=len(V); V+=[M@v.co for v in o.data.vertices]; F+=[[i+k for i in p.vertices] for p in o.data.polygons]
    T=BVHTree.FromPolygons(V,F)
    for o in list(bpy.data.objects):
        if o.name.split('.')[0]=='rib':
            for v in o.data.vertices:
                h=T.ray_cast(Vector((v.co.x,v.co.y,3.)),Vector((0,0,-1)))[0]
                if h: v.co.z=h.z+.0025
            [setattr(m,'thickness',.0012) for m in o.modifiers if m.type=='SOLIDIFY']; print('RIB',len(o.data.vertices))
def bon(st,u,t):
    i=int(round(t*30)); chair(9.); tc.back(st,1,4.2); s=st['sun']; d=s.rotation_euler.to_matrix()@Vector((0,0,1)); P=Vector((-1.2,-3.2,.8))
    if 'fl' not in st: flat(st['c']); clean(st['c']); st['fl']=1; print('SUN',tuple(round(x,2) for x in d))
    if 'sh' not in st:
        bpy.ops.mesh.primitive_plane_add(size=9.,location=tuple(P+d*7.),rotation=d.to_track_quat('Z','Y').to_euler()); o=bpy.context.object; o.name='awning'; o.data.materials.append(mat('aw',(.2,.2,.2),1.)); o.visible_camera=o.visible_glossy=o.visible_diffuse=False; st['sh']=o
    st['sh'].hide_render=i!=0; cam(st,(-2.02,-5.35,1.86),(-1.18,-3.20,.80),70)
    print('SUNDIR',tuple(round(x,2) for x in d))
    if i==2:
        m=bpy.data.materials.new('ramp'); m.use_nodes=True; q=N(m); q.n.clear(); g=q.n.new('ShaderNodeNewGeometry'); e=q.n.new('ShaderNodeEmission'); o_=q.n.new('ShaderNodeOutputMaterial'); side=d.cross(Vector((.45,1,0)).normalized()).normalized()
        k=q.m('ADD',.5,q.m('MULTIPLY',q.vm('DOT_PRODUCT',q.vm('SUBTRACT',g.outputs['Position'],tuple(P)),tuple(side)),.22)); q.l.new(k,e.inputs[0]); q.l.new(e.outputs[0],o_.inputs[0]); bpy.context.view_layer.material_override=m; S=b3d.S; S.cycles.use_denoising=False; S.view_settings.view_transform='Raw'; S.view_settings.look='None'; S.view_settings.exposure=0; st['bg'].inputs[1].default_value=0
SHB={'bon':(2/30,1,130,stage_(True),bon)}
if __name__=='__main__': main('pilot',SHB,1920,1080)
