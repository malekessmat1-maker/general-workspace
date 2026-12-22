from comp import *
HIT=[.45,1.45,2.35,3.15,3.85,4.45,4.95]; K='一二三四五六七'; AN='١٢٣٤٥٦٧'
def over(x,t):
    b=t-T['b']
    for i,h in enumerate(HIT):
        n=HIT[i+1] if i<6 else 6.2
        if h<=b<n: k=b-h; s=230; a=text_alpha(K[i],JP,s); x=put(x,a,GOLD,cx=W*.835,cy=H*.44,alpha=smooth(k/.07)*(1-smooth((k-(n-h)+.12)/.12)),shadow=.5,blur=max(0,1-k/.12)*8,glow=1.2*math.exp(-k*5)); x=tag(x,f'{i+1} / 7',W*.835,H*.62,INK,smooth(k/.1)*(1-smooth((k-(n-h)+.12)/.12))*.8,24,.3)
    return jp(x,t,T['c']+1.95,T['d']-.03,'七転び八起き',W-170,205,92)
def pre(x,t):
    if T['d']<=t<T['e']: return slide(x,62)
    for h in HIT:
        k=t-T['b']-h
        if 0<=k<.28: d=9*math.exp(-k*14); return cv2.warpAffine(x,np.float32([[1.01,0,-9+d*math.sin(k*90)],[0,1.01,-5+d*math.cos(k*70)]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
    return x
T,E0,END=setup('daruma','takai',[
 ('a',.3,3.3,'دي داروما. لعبة يابانية عنيدة.','This is a daruma. A very stubborn Japanese doll.'),
 ('c',.35,3.7,'تقع سبع مرات… تقوم تمانية.','Fall seven times… rise eight.'),
 ('d',.5,4.45,'وفيلم تاكاي زيّها.','TAKAI film is exactly like that.'),
 ('e',.3,4.4,'العين التانية بتترسم لما الوعد يتحقق.','The second eye is painted when the promise is kept.')],
 ('وعدنا: ضمان لحد 15 سنة.','Our promise: a warranty of up to 15 years.'),over=over,pre=pre,dark=.78)
def sound(out):
    m=Mix(END); bed(m,(73.4,110.,146.8,220.),.05); B=T['b']
    m.music('j490663',2.0,.42,env=((0,0),(B-.6,0),(B,.75),(T['c']-.03,1),(T['c']+.02,0),(T['c']+2.05,0),(T['c']+2.15,1),(E0+2.5,.8),(END,.4)))
    m.add(0,noise(B,80,500,4),.02,a=.4,b=.4,peak=False); m.add(.15,'3109',.32,rate=.8,wet=.5,vt=3); m.add(.15,sub(66,38,1.8),.25)
    for i,h in enumerate(HIT):
        t=B+h; m.add(t-.26,'2607',.20,rate=1.3,pan=-.6 if i%2==0 else .6); m.add(t-.01,'2182',.80,rate=1.0+.05*i,dur=.4,wet=.2,vt=1.2); m.add(t,sub(120,46,.45),.85); m.add(t+.18,'2422',.0); m.add(t+.35,'756',.08,rate=1.5,dur=.4)
    C=T['c']; m.add(C,'2919',.0); m.add(C,sub(74,30,1.8),.9); m.add(C+.05,'1177',.30,dur=2.1,b=.5); m.add(C+1.35,'337',.22,rate=.8,wet=.3); m.add(C+2.02,'2604',.35,rate=1.2); m.add(C+2.22,'1067',.38,off=.02,rate=.75,dur=3.,b=1.4,wet=.3)
    for i,(x) in enumerate((.35,.90,1.45)): q=T['d']+x; m.add(q-.01,'2182',.5,rate=1.6,dur=.25); m.add(q,'2980',.20,rate=1.5,dur=.4,wet=.2); m.add(q,sub(130,52,.3),.5)
    m.add(T['d']+2.3,'2604',.22,rate=.6,wet=.4); m.add(T['d']+3.6,'3109',.30,rate=1.12,wet=.5,vt=2.6)
    m.add(T['e']+.75,noise(1.8,1500,7000,3),.055,a=.6,b=.6); m.add(T['e']+2.65,'3109',.40,wet=.5,vt=3); m.add(T['e']+2.65,sub(70,38,1.6),.5); m.add(E0,sub(62,34,1.8),.45); m.save(out)
if __name__=='__main__': go(sound)
