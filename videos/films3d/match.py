from comp import *
def over(x,t):
    if T['a']+.4<t<T['b']-.05: x=tag(x,"90'",W-190,150,INK,smooth((t-T['a']-.4)/.4)*.85,58,.05,INTER_M)
    return x
def pre(x,t): return slide(x,-66) if t<T['b'] else x
T,E0,END=setup('match','supakoto',[
 ('a',.4,3.2,'شارع ضيّق. كورة. وعربيتك.','A narrow street. A ball. And your car.'),
 ('c',.4,4.2,'الدقيقة ٩٠… والشارع كله ساكت.','Minute 90… and the whole street goes quiet.'),
 ('d',1.15,2.7,'آه.','Oh.'),
 ('e',1.7,4.25,'العلامة؟ راحت.','The mark? Gone.'),
 ('f',.4,3.55,'كمّلوا الماتش.','Play on, boys.')],
 ('العب براحتك.','Play all you want.   ·   Save your future.'),over=over,pre=pre,dark=.72)
def sound(out):
    m=Mix(END); bed(m,(73.4,110.,146.8,174.6),.035,holes=((T['d']+.45,T['d']+1.),)); K=T['b']+.45; D=T['d']+.50; F=T['f']
    m.music('j267451',2.0,.36,env=((0,.7),(K-.02,.9),(K+.02,0),(F+.1,0),(F+.35,1),(E0+3,.9),(END,.4)))
    m.add(0,'2264',.20,off=1,dur=K+.05,a=.4,b=.05); m.add(0,'347',.10,dur=K,a=.4,b=.05); m.add(.35,'2089',.0)
    for i,t in enumerate((.55,1.15,1.62)): m.add(t,'2077',.18-.03*i,dur=.35)
    m.add(T['b']+.05,'2607',.18,rate=1.2); m.add(K-.01,'2108',.85); m.add(K,'2099',.40); m.add(K,sub(130,50,.35),.7)
    m.add(T['c'],'1177',.30,dur=4.5,a=.3,b=.1); m.add(T['c']+.1,'2658',.16,rate=.6,dur=4.2,a=.5,b=.2)
    for i in range(5): q=T['c']+.35+i*.88; m.add(q,'498',.42+.07*i,dur=.8); 
    m.add(T['c']+2.6,'784',.26,rate=.9,dur=T['d']+.48-T['c']-2.6,b=.02)
    m.add(D-.01,'2112',.85,wet=.2); m.add(D,'2980',.34,rate=.62,dur=.7,hi=1800,wet=.25); m.add(D,sub(112,36,.8),1.)
    for i,t in enumerate((.75,1.25,1.6)): m.add(D+t,'2077',.24-.06*i,dur=.4)
    m.add(D+1.0,'2266',.0); m.add(T['e']+.1,noise(4.2,120,700,3),.014,a=.4,b=.4,peak=False); m.add(T['e']+1.0,'2604',.24,rate=.55,wet=.4); m.add(T['e']+1.1,'871',.10,wet=.5); m.add(T['e']+3.1,'3109',.36,wet=.5,vt=2.6)
    m.add(F+.05,'615',.22,wet=.25); m.add(F+.3,'2264',.26,off=6,dur=END-F-1.,a=.3,b=2.2); m.add(F+.9,'2099',.35,pan=.5); m.add(F+.5,'2110',.0); m.add(E0,sub(62,34,1.8),.35); m.save(out)
if __name__=='__main__': go(sound)
