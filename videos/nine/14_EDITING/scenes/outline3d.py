"""side silhouette of the car -> outline points for 'Sound'"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); import b3d; from b3d import *
reset(1600,600,4); e,ms=car('concept',length=4.4); e.rotation_euler=(0,0,-math.pi/2); m=bpy.data.materials.new('w'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); q=n.new('ShaderNodeEmission'); o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(q.outputs[0],o.inputs[0])
for x in ms: x.data.materials.clear(); x.data.materials.append(m)
b3d.S.view_settings.view_transform='Standard'; c=camera((0,-60,.75),(0,0,.75),50); c.data.type='ORTHO'; c.data.ortho_scale=5; b3d.S.render.filepath='/home/user/nine/raw/outline.png'; b3d.S.render.image_settings.file_format='PNG'; bpy.ops.render.render(write_still=True)
