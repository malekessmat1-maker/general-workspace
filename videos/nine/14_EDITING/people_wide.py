"""SUPAKOTO 3 in 16:9: the case file. The evidence photo on the left (from the clean vertical master), the report typing itself on the right. ASP=h only."""
from eng import *
import people as P
DUR=P.DUR; E0=P.E0; SRC='/home/user/nine/fin/people_v_clean.mp4'; PW=800
OBJ={'١':('كوباية شاي','a glass of tea'),'٢':('شنطة سفر، ٢٣ كيلو','a suitcase, 23 kg'),'٣':('عجلة','a bicycle'),'٤':('ضوافر','fingernails')}
_v={'c':None,'i':-9,'f':None}
def frame(t):
    i=int(round(t*30))
    if _v['c'] is None: _v['c']=cv2.VideoCapture(SRC)
    if i!=_v['i']:
        if i!=_v['i']+1: _v['c'].set(cv2.CAP_PROP_POS_FRAMES,i)
        ok,f=_v['c'].read(); _v['f']=f if ok else _v['f']; _v['i']=i
    return _v['f'][...,::-1].astype(np.float32)/255
_b={}
def paper():
    if 'p' not in _b:
        yy,xx=np.mgrid[0:H,0:W].astype(np.float32); g=np.exp(-(((xx-W*.72)/900)**2+((yy-H*.42)/700)**2))[...,None]; x=np.array([.030,.032,.037],np.float32)+g*np.array([.040,.042,.047],np.float32)
        x[118:120,PW+90:W-90]+=.10; x[H-262:H-260,PW+90:W-90]+=.07; _b['p']=x
    return _b['p'].copy()
def typed(s,t,t0,cps=.042): return s[:int(np.clip((t-t0)/cps,0,len(s)))]
def draw(t):
    if t<1.75 or t>=E0: return P.draw(t)
    f=frame(t); k=PW/1080; h=int(H/k); y0=int((1920-h)*(.44 if t<21.2 else .46)); x=paper(); x[:,:PW]=cv2.resize(f[y0:y0+h],(PW,H),interpolation=cv2.INTER_AREA); sh=np.exp(-np.arange(W-PW,dtype=np.float32)/46)[None,:,None]; x[:,PW:]*=1-.55*sh; R=W-96
    a=sm((t-1.75)/.4)*(1-sm((t-E0+.3)/.3)); x=put(x,txt('محضر خدوش',ARB,44),INK,R,74,a,0,anchor='r'); x=put(x,txt('Scratch report',IM,26),INK*.6,PW+96,76,a,0,anchor='l'); y=182
    for i,(s,e,n,w_,en) in enumerate(P.EX):
        if t<s: break
        on=1. if (t<e+.25 or t>21.2) else .42; on*=a; o,oe=OBJ[n]; l1=typed(f'دليل {n}: {o}',t,s+.05); l2=typed(f'{"المتهمة" if n in "٢٤" else "المتهم"}: {w_}',t,s+.75)
        if l1: x=put(x,txt(l1,ARB,48),INK,R,y,on,0,anchor='r')
        if l2: x=put(x,txt(l2,AR,42),np.array([1.,.50,.47],np.float32),R,y+58,on,0,anchor='r')
        x=put(x,txt(f'Exhibit {i+1}: {oe}',IM,25),INK*.68,PW+96,y+4,on*sm((t-s-.35)/.3),0,anchor='l'); x=put(x,txt(f'The accused: {en}',IM,25),np.array([1.,.50,.47],np.float32)*.85,PW+96,y+60,on*sm((t-s-1.05)/.3),0,anchor='l'); y+=154
    if CLEAN_: return x
    for i,(s,e,ar,en) in enumerate(P.CAP):
        z=min([e+.25]+[c[0] for c in P.CAP[i+1:i+2]]); q=win(t,s,z,.14,.2 if z==e+.25 else .1)      # the old line is gone before the next one appears
        if q>0: z=fit(ar,ARB,66,W-PW-190); x=put(x,txt(ar,ARB,z),INK,R,H-172,q,0,anchor='r'); x=put(x,txt(en,IM,30),INK*.72,R,H-96,q,0,anchor='r')
    return x
CLEAN_=bool(os.environ.get('CLEAN'))
def sound(m): P.sound(m)
if __name__=='__main__': mk('people_wide',draw,DUR,sound,-16)
