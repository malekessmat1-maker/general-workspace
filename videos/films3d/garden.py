from comp import *
def over(x,t): return jp(x,t,T['b']+.35,T['c']-.02,'枯山水',W-190,300,104,color=np.array([30,24,20],np.float32)/255,glow=0)
def pre(x,t):                                # keep the edge of the sand out of frame
    if t<T['b']: return cv2.warpAffine(x,np.float32([[1.07,0,-67],[0,1.07,-150]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    return cv2.warpAffine(x,np.float32([[1.06,0,-115],[0,1.06,66]]),(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE) if T['d']<=t<T['e'] else x
T,E0,END=setup('garden','takai',[
 ('a',.6,4.2,'كل يوم الصبح، في جناين اليابان…','Every morning, in the gardens of Japan…'),
 ('b',.3,3.45,'…بيمسحوا أثر امبارح.','…they rake yesterday away.'),
 ('c',.75,2.55,'كل حاجة بتسيب أثر.','Everything leaves a mark.'),
 ('d',2.3,5.4,'بس فيه حاجات بتعرف تنسى.','But some things know how to forget.'),
 ('e',.7,4.5,'فيلم تاكاي بيعالج خدوشه بنفسه.','TAKAI film heals its own scratches.')],
 ('صفحة جديدة كل يوم.','A clean page, every day.   ·   Up to a 15-year warranty'),over=over,pre=pre,dark=.82)
def sound(out):
    m=Mix(END); bed(m,(73.4,110.,164.8,220.),.05,holes=((T['c']+.40,T['c']+1.2),)); I=T['c']+.42; r=np.random.default_rng(5)
    m.add(0,'2464' if 0 else '2473',.16,off=1,dur=T['c']+.3,a=.8,b=.2); m.add(0,'2427',.10,dur=T['c']+.3,a=.5,b=.3)
    m.music('j140474',.0,.60,env=((0,.7),(I-.2,.8),(I,.0),(T['d']+1.9,0),(T['d']+3.2,1),(E0+3,1),(END,.5)))
    x=noise(4.2,900,6500,7)*(.55+.45*np.abs(np.sin(np.arange(int(4.2*SR))/SR*1.6))[:,None]); m.add(.1,x,.12,a=.5,b=.4); m.add(.1,'1494',.20,rate=.55,wet=.1); m.add(2.0,'1494',.18,rate=.5,wet=.1)
    m.add(I-.01,'2498',.75,rate=.9); m.add(I,sub(95,36,.8),.95); m.add(I+.05,'756',.30,rate=.9); m.add(I+.1,'1273',.10,dur=1.6,b=.6)
    for i in range(6): q=T['d']+.15+.17*i; m.add(q,'2498',.42+.04*i,rate=1.+.06*i,pan=(-.5 if i%2==0 else .5)); m.add(q,sub(100-6*i,40,.35),.42)
    W0=T['d']+5.6*.42; m.add(W0,'2658',.30,rate=.9,dur=3.2,a=1.,b=1.); m.add(W0,'1494',.30,rate=.42,wet=.3); m.add(W0+.1,'3109',.34,rate=.85,wet=.5,vt=3)
    H0=T['e']+1.0; m.add(T['e'],sub(62,36,1.6),.4); m.add(H0,'2604',.20,rate=.55,wet=.35); m.add(H0+.2,'871',.11,rate=.9,wet=.5); m.add(H0+2.4,'3109',.26,rate=1.12,wet=.5,vt=2.6); m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
