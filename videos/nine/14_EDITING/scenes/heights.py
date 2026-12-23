"""height maps (seen from above) of the things we drape: car, sofa, armchair"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); import b3d; from b3d import *; import numpy as np
for n in sys.argv[1:]:
    reset(64,64,1)
    if n=='car': car('concept',length=4.4); X,Y=1.25,2.45
    elif n=='sofa': o=poly('Sofa_01',1.57*1.25); b3d.bpy.context.view_layer.update(); o.location.z=o.dimensions.z/2; X,Y=1.3,.8
    else: o=poly('ArmChair_01',1.07*1.08); b3d.bpy.context.view_layer.update(); o.location.z=o.dimensions.z/2; X,Y=.75,.75
    bpy.context.view_layer.update(); dg=bpy.context.view_layer.depsgraph; d=.025; xs=np.arange(-X,X+d/2,d); ys=np.arange(-Y,Y+d/2,d); Hh=np.zeros((len(ys),len(xs)),np.float32)
    for j,y in enumerate(ys):
        for i,x in enumerate(xs):
            r=b3d.S.ray_cast(dg,Vector((x,y,4)),Vector((0,0,-1))); Hh[j,i]=r[1].z if r[0] else 0
    np.savez(f'/home/user/nine/sim/h_{n}.npz',h=Hh,x0=-X,y0=-Y,d=d); print(n,Hh.shape,Hh.max())
