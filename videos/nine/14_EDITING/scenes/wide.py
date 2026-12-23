"""widescreen cameras for T1 'Hidden' and S1 'He asks about the car': the same sets and the same moves, framed for 16:9 instead of cropped to it.
wide.py covered|lc|street test NAME:u ... / render [NAMES]"""
import sys; W3=sys.argv.pop(1); sys.path.insert(0,'/home/user/general-workspace/videos/nine/14_EDITING/scenes'); import math
FL=.745                                                    # where the floor meets the tyres, as a share of the frame height: captions sit below it
if W3=='street':
    import street3d as s3; from street3d import *
    def wd(k):
        p=pose(k)
        def f(st,u,t):
            if not st.get('w'):                            # portrait rows 490-1746 of the 9:16 picture, with the street carrying on at both sides (see WIDE in ask.py)
                c=st['cam'].data; k0=c.lens; c.lens=k0*.86; full=9.7; h=full/.86*9/16; w=full/.86; mid=3.35+full*(.5-(490+1080/.86/2)/1920); c.shift_y=(mid-2.35)/w; st['w']=1
            p(st,u,t)
        return f
    main('askbg_h',{k:(v[0],v[1],30,sides,wd(k)) for k,v in SH.items()},1440,810)
elif W3=='lc':
    from lc3d import *
    def cam(st,y,lens,D=12.7):
        w=36/lens*D; h=w*9/16; st['cam'].data.shift_y=((FL-.5)*h-1.35)/w; look(st['cam'],(-D,y,1.35),(0,y,1.35),lens=lens)
    def wcover(st,u,t): frame(st['o'],st['P'],0); light(st,0); cam(st,.12-.10*u,74-2*u,13.2)
    def wpull(st,u,t):
        f=(t-.5)*30; P=st['P']; frame(st['o'],P,max(0,f)); st['o'].hide_render=f>len(P)+3; light(st,sm((t-.7)/1.5)); b=sm((t-1.0)/1.9); cam(st,.10-.12*b,72-14*b)
    def wh(st,u,t): st['o'].hide_render=True; light(st,1.); cam(st,-.02,58)
    main('covered_h',{'pull':(3.1,2,30,garage,wpull),'cover':(4.6,46,30,garage,wcover),'hero':(.0334,2,40,garage,wh)},1440,810)
else:
    from covered3d import *
    def wsal(st,u,t): look(st['cam'],(-.18+.36*u,-4.75+.35*u,1.32),(0,.4,1.20),lens=34)
    def wrem(st,u,t): look(st['cam'],(.03-.05*u,-.27+.03*u,.34-.02*u),(-.012,.012,.0),focus=(0,-.02,.02),lens=54)
    def wnish(st,u,t): look(st['cam'],(.09-.18*u,-2.45+.35*u,1.20),(0,0,1.10),focus=(-.05,-.15,.98),lens=56)
    main('covered_h',{'salon0':(6.2,31,30,salon(1),wsal),'remote':(3.6,18,30,remote,wrem),'nish':(3.8,19,30,nish,wnish),'salon1':(3.,22,30,salon(0),wsal)},1440,810)
