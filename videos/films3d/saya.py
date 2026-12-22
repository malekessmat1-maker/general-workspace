from comp import *
def over(x,t): return jp(x,t,T['c']+.5,T['d']-.05,'鞘',W-210,250,190)
T,E0,END=setup('saya','takai',[
 ('a',.6,4.05,'أحسن سيف في اليابان…','The finest sword in Japan…'),
 ('b',.5,3.7,'…بيقضي عمره في غمده.','…spends its life in its sheath.'),
 ('c',.5,4.4,'مش عشان ضعيف. عشان غالي.','Not because it is weak. Because it is precious.'),
 ('d',.6,5.1,'وعربيتك كمان ليها غمد.','Your car has a sheath too.'),
 ('e',.4,4.3,'بس ما حدش بيشوفه.','Only, nobody can see it.')],
 ('احمي اللي يستاهل.','Protect what deserves it.   ·   Up to a 15-year warranty'),over=over)
def sound(out):
    m=Mix(END); bed(m,(65.4,98.,130.8,196.),.07); C=T['b']+4.0*.80
    m.music('j141355',1.2,.50,env=((0,0),(T['c']-.2,0),(T['c']+.1,.9),(T['d'],.8),(E0+3,1),(END,.5)))
    m.add(0,noise(T['c'],70,420,5),.030,a=1.,b=.4,peak=False); m.add(.3,'2798',.30,rate=.62,wet=.6,vt=3,lo=700); m.add(1.7,'3109',.16,rate=.7,wet=.6,vt=3); m.add(.05,sub(58,36,2.2),.16)
    m.add(T['b']+.25,'2799',.50,rate=.62,dur=2.6,a=.3,b=.4,lo=500,wet=.25); m.add(T['b']+.3,'2760',.34,rate=.6,off=0,wet=.3); m.add(T['b']+.4,noise(C-T['b']-.4,900,5200,8),.09,a=1.,b=.25,peak=False)
    m.add(C-.015,'2182',.95,rate=1.25,dur=.35,wet=.35,vt=2); m.add(C,'2858',.45,wet=.3); m.add(C,sub(105,42,.6),.75)
    m.add(T['c'],'1067',.24,off=0.02,rate=.62,dur=5,b=1.5,wet=.4,vt=3); m.add(T['c'],sub(60,36,2),.55)
    m.add(T['d'],sub(64,34,1.6),.5); m.add(T['d']+.45,'1481',.30,rate=.45,wet=.3) if 0 else m.add(T['d']+.45,'2604',.34,rate=.5,wet=.3); m.add(T['d']+.6,'2799',.12,rate=.5,dur=3.6,a=.8,b=.8,lo=1500,wet=.5); m.add(T['d']+4.95,'2858',.35,wet=.4); m.add(T['d']+4.95,'3109',.30,wet=.5,vt=2.6)
    m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
