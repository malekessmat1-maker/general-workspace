from comp import *
MV=[.35,1.15,1.95,2.85,3.55]
T,E0,END=setup('king','supakoto',[
 ('a',.5,3.8,'كل لعبة ليها ملك.','Every game has a king.'),
 ('b',.45,4.4,'وكل يوم، حد بيحاول يقرّبله.','And every day, someone comes for him.'),
 ('c',1.0,2.9,'كِش.','Check.',dict(size=92)),
 ('d',1.0,3.65,'مش النهارده.','Not today.'),
 ('e',.4,4.25,'عشان الملك… متغطّي.','Because the king… is covered.')],
 ('احمي الملك الأول.','Protect the king first.   ·   Save your future.'))
def sound(out):
    m=Mix(END); bed(m,(65.4,98.,130.8,155.6),.05); H=T['d']+.30; C=T['c']
    m.music('t633037',24,.34,env=((0,.5),(T['b'],.7),(C+2.6,1),(H-.04,1),(H,.0),(H+2.1,0),(T['e'],.9),(E0+3,.9),(END,.4)))
    m.add(0,'1072',.20,dur=C+.4,b=.4,wet=.2); m.add(.02,sub(60,34,2),.25)
    for i,t in enumerate(MV): q=T['b']+t; m.add(q-.30,'1534' if 0 else '191',.12,rate=1.6,dur=.35,pan=-.5+.25*i); m.add(q+.40,'2182',.62+.05*i,rate=1.35-.08*i,dur=.3,wet=.35,vt=1.8,pan=-.4+.2*i); m.add(q+.40,sub(110-6*i,46,.35),.5)
    m.add(C+.15,'191',.26,rate=.8,dur=2.3,wet=.2); m.add(C+.2,'784',.24,rate=.9,dur=2.45,b=.02); m.add(C+2.64,'2182',.5,rate=.9,dur=.3,wet=.3)
    m.add(H-.01,'2183',.55,rate=.6,wet=.4,vt=2.4); m.add(H,'1067',.24,off=.02,rate=1.1,dur=3,b=1.5,wet=.4); m.add(H,sub(120,34,1.4),1.); m.add(H+.05,'2604',.2)
    m.add(H+1.45,'2182',.60,rate=.75,dur=.4,wet=.3); m.add(H+1.45,sub(88,36,.6),.6); m.add(H+1.66,'2182',.28,rate=.95,dur=.3); m.add(H+1.82,'3141',.16,rate=.8)
    m.add(T['e'],sub(64,34,1.8),.6); m.add(T['e']+3.4,'3109',.25,wet=.5,vt=2.6); m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
