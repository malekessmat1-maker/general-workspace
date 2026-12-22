from comp import *
def pre(x,t): return slide(x,66) if t>=T['d'] else x
T,E0,END=setup('domino','supakoto',[
 ('a',.35,2.9,'كل خدش بيبدأ بحاجة صغيرة.','Every scratch starts with something small.'),
 ('b',2.6,5.2,'وبتكبر… وبتكبر.','Then it grows. And grows.'),
 ('c',2.0,3.7,'بس هنا… تقف.','But here… it stops.'),
 ('d',.4,4.05,'كله وقع. إلا هي.','Everything fell. Except her.')],
 ('وقّفها قبل ما توصل.','Stop it before it gets there.   ·   Save your future.'),pre=pre)
def sound(out):
    import domino_t
    m=Mix(END); bed(m,(61.7,92.5,123.5,185.),.05); H=T['c']+1.45; r=np.random.default_rng(8)
    m.music('j552507',30,.40,env=((0,.0),(T['b']-.9,.15),(T['b'],.6),(T['c'],1),(H-.03,1),(H,0),(T['d']-.1,0),(T['d']+.6,.8),(E0+3,.7),(END,.4)))
    m.add(0,noise(T['b'],60,380,3),.02,a=.4,b=.4,peak=False); m.add(.6,'756',.0); m.add(2.0,noise(.36,700,4200,3),.06,a=.05,b=.05,peak=False); m.add(2.35,'2182',.35,rate=1.9,dur=.2)
    for i,(t,big) in enumerate(domino_t.hits(T)): m.add(t-.01,'2182',.22+.55*big,rate=1.9-1.15*big+r.uniform(-.04,.04),dur=.25+.2*big,pan=-.45+.6*big,wet=.12+.2*big); m.add(t,sub(150-90*big,42,.2+.4*big),.12+.6*big)
    m.add(T['c']+.2,'337',.30,rate=.55,wet=.3); m.add(T['c']+.1,'784',.30,rate=1.,dur=1.33,b=.02)
    m.add(H-.01,'2182',.85,rate=.62,dur=.5,wet=.4,vt=2.4); m.add(H,'2183',.42,rate=.55,wet=.5,vt=3); m.add(H,sub(118,30,1.8),1.); m.add(H+.05,'1067',.16,off=.02,rate=1.1,dur=2.5,b=1.4,wet=.4); m.add(H+1.15,'2182',.42,rate=.55,dur=.4,wet=.3); m.add(H+1.15,sub(76,34,.7),.6)
    m.add(T['d']+.1,'2604',.18,rate=.6,wet=.3); m.add(T['d']+3.2,'3109',.25,wet=.5,vt=2.6); m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
