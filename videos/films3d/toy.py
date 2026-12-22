from comp import *
def pre(x,t): return slide(x,70 if t<T['c'] or T['d']<=t<T['e'] else 70*smooth((t-T['c']-1)/2.6) if t<T['d'] else 0)
T,E0,END=setup('toy','supakoto',[
 ('a',.5,4.2,'فاكر العربية اللي ما كنتش بتخلّي حد يلمسها؟','Remember the car you never let anyone touch?'),
 ('b',.35,3.65,'فضلت في علبتها… زي الجديدة.','It stayed in its box… good as new.'),
 ('c',.35,2.1,'كبرت.','You grew up.'),('c',2.35,4.65,'وكبرت معاك.','So did the car.'),
 ('d',.3,3.4,'بس دي اتعملت تمشي.','But this one was made to be driven.'),
 ('e',.5,4.8,'يبقى خلّي العلبة عليها… من غير ما تتشاف.','So keep the box on. Just make it invisible.')],
 ('لسه ممنوع اللمس.','Still not to be touched.   ·   Save your future.'),pre=pre)
def sound(out):
    m=Mix(END); bed(m,(87.3,130.8,174.6,220.),.035); Dl=T['d']+3.6*.72
    m.music('j155583',4.0,.46,env=((0,.8),(T['c']-.1,.8),(T['c']+1.9,.35),(T['c']+2.3,1),(T['d'],.9),(E0+3,1),(END,.5)))
    m.add(0,'700',.0); m.add(.1,'3204',.18,rate=.9,wet=.2); m.add(T['b'],'852',.10,rate=.8,dur=1.2); m.add(T['b']+.1,'2604',.12,rate=.6)
    m.add(T['c']+.5,'784',.22,rate=1.,dur=1.75,b=.05); m.add(T['c']+2.25,sub(84,32,1.8),.95); m.add(T['c']+2.25,'2182',.45,rate=.6,wet=.4,vt=2); m.add(T['c']+2.3,'2604',.22,rate=.6)
    m.add(T['d']+.15,'854',.22,rate=.7,dur=1.4,b=.4,wet=.2); m.add(T['d']+.2,'486',.40,rate=.7,wet=.25); m.add(T['d']+.8,'2607',.28,rate=.7); m.add(Dl-.02,'483',.40,rate=.6,wet=.3); m.add(Dl,'3141',.20,rate=.9); m.add(Dl,sub(92,40,.6),.65)
    m.add(T['e']+.45,'2604',.30,rate=.5,wet=.3); m.add(T['e']+.5,noise(3.9,2500,9000,4),.022,a=1.,b=1.,peak=False); m.add(T['e']+4.35,'3109',.32,wet=.5,vt=2.6); m.add(T['e']+4.35,'2858',.20,wet=.4); m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
