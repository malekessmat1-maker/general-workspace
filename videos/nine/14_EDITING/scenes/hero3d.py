"""T1, the last look: the same garage, the cover gone, one large still"""
import sys; sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); from lc3d import *
def h(st,u,t): st['o'].hide_render=True; light(st,1.); look(st['cam'],(-12.7,-.32,1.35),(0,-.32,1.35),lens=66)
if __name__=='__main__': main('hero',{'hero':(.0334,2,40,garage,h)},1512,2688)
