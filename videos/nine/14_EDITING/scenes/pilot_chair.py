"""عم رجب never leaves his chair: the chair itself, in the two views that were rendered without it (his friend's close view, and the car's face).
Only the strip round the chair is rendered; `band` lays it over the finished background.   pilot_chair.py extra chn:0-0"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from pilot_plates import *; import pilot_plates as pp
def border(x0,x1,y0,y1): r=b3d.S.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x=x0/1920,x1/1920; r.border_min_y,r.border_max_y=1-y1/1080,1-y0/1080
def chn(st,u,t): near(st,u,t); chair(.95,.25); border(1480,1920,300,1080)
def chc(st,u,t): i=int(round(t*30)); nose(st,i/2,t); chair(.95,.25); border(860,1500,330,760)
def chm(st,u,t): chc(st,u,t)
SH3=dict(chn=one(100,stage_(),chn),chc=(3/30,1,100,stage_(True),chc),chm=(3/30,1,10,stage_(True),matte(chm)))
if __name__=='__main__': main('pilot',SH3,1920,1080)
