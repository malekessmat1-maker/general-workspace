"""contact sheet of library models: sheet3d.py out.jpg a,b,c"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/films3d'); from b3d import *
L=sys.argv[2].split(','); reset(1000,600,6,thr=.2); world((.5,.5,.5),.7); C=6
for i,n in enumerate(L):
    try: o=poly(n,.95,(i%C*1.15,0,-(i//C)*1.25)); print(n,[round(v,2) for v in o.dimensions])
    except Exception as e: print('X',n,e)
area('k',(2,-6,4),(3,0,-1),5,500); camera((2.9,-10,-.8),(2.9,0,-1.2),46); bpy.context.scene.render.filepath=sys.argv[1]; bpy.ops.render.render(write_still=True)
