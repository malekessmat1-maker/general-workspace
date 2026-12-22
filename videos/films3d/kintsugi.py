from comp import *
def over(x,t):
    x=jp(x,t,T['c']+2.9,T['e']-.1,'金継ぎ',W-190,300,104); return x
T,E0,END=setup('kintsugi','takai',[
 ('a',.5,3.85,'في اليابان، لما حاجة غالية تتكسر…','In Japan, when something precious breaks…'),
 ('c',.9,5.2,'…بيصلّحوها بالدهب.','…they mend it with gold.'),
 ('d',.3,3.8,'والكسر يبقى أجمل حتة فيها.','And the crack becomes its most beautiful part.'),
 ('e',.5,4.2,'بس عربيتك مش طبق.','But your car is not a bowl.'),
 ('f',.7,4.9,'الأحلى إن العلامة ما توصلّهاش.','Better that the mark never reaches it.')],
 ('جمال من غير كسر.','Beauty, without the break.   ·   Up to a 15-year warranty'),over=over)
def sound(out):
    m=Mix(END); bed(m,holes=((T['b']+.28,T['b']+1.9),)); I=T['b']+.30; r=np.random.default_rng(2)
    m.music('j120597',4.2,.95,env=((0,.9),(I-.25,.9),(I-.05,0),(T['c']+.4,0),(T['c']+2.4,1),(E0+3,1),(END,.6)))
    m.add(.2,noise(I,120,900,3),.010,a=.6,b=.2,peak=False)
    m.add(I-.30,'1461',.22,rate=1.2); m.add(I-.012,'2183',.85,wet=.35,vt=2.2); m.add(I,'759',.75,off=0.05,wet=.3,rate=1.1); m.add(I+.05,'1430',.0); m.add(I,sub(110,38,.7),1.)
    for i in range(9): m.add(I+.35+i*.19+r.uniform(-.05,.05),'2183',.10+.10*r.random(),rate=r.uniform(1.4,2.1),pan=r.uniform(-.6,.6),dur=.5,wet=.5,vt=2)
    J=T['c']+5.6*.56
    for i in range(12): m.add(J-1.5+1.5*(i/12)**.6,'2835',.10+.05*r.random(),off=.2+.1*i,dur=.12,rate=1.5,pan=r.uniform(-.5,.5),wet=.5)
    m.add(T['c']+.1,'784',.20,rate=.9,b=.3,dur=J-T['c']-.1); m.add(J-.01,'2183',.22,rate=.8,dur=.4,wet=.5); m.add(J,'3109',.45,wet=.45,vt=2.6); m.add(J,sub(80,44,1.2),.45); m.add(J+.1,'871',.10,wet=.4)
    m.add(T['e']-.02,sub(66,34,1.6),.6); m.add(T['e']+.1,'1528',.16,rate=.8,wet=.4)
    for i in range(16): m.add(T['e']+.25+i*.2,'2183',.05+.04*r.random(),rate=r.uniform(2,2.8),dur=.25,pan=r.uniform(-.7,.7),wet=.5)
    m.add(T['f']+.1,'2604',.22,rate=.7,wet=.3); m.add(T['f']+2.7,'3109',.28,rate=1.12,wet=.5,vt=2.6); m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
