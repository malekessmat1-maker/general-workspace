"""T1, the last look: the same garage, the cover gone, one large still"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from lc3d import *
def h(st,u,t): st['o'].hide_render=True; light(st,1.); st['cam'].data.shift_y=.115; look(st['cam'],(-12.7,.0,1.35),(0,.0,1.35),lens=46.5)
if __name__=='__main__': main('hero',{'hero':(.0334,2,40,garage,h)},1512,2688)
