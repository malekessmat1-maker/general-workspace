"""cuts every take into its lines and works out the mouth for each. Writes vo/pilot/lines.json:
{take:[{f,a,b,text,w:[[word,t0,t1]],m:[mouth per frame],j:[jaw],e:[loudness]}]}  times inside a line start at 0 = the first sound"""
import json, numpy as np, librosa, sys, re; sys.path.insert(0,'.'); from lipsync import shapes
V='/home/user/nine/vo/pilot/'; A='/home/user/nine/vo/audition/'; FPS=30; OUT={}
def env(y,h=160): n=len(y)//h; return 20*np.log10(np.sqrt((y[:n*h].reshape(n,h)**2).mean(1))+1e-6)
def gaps(y,th=-34,least=.10):
    e=env(y); q=e<np.percentile(e,95)+th; G=[]; i=0
    while i<len(q):
        if q[i]:
            j=i
            while j<len(q) and q[j]: j+=1
            if (j-i)*.01>=least: G.append((i*.01,j*.01))
            i=j
        else: i+=1
    return G
def speech(W):
    """drops the stage directions in [brackets], however many words they have"""
    R,on=[],False
    for w in W:
        if w[0].startswith('['): on=True
        if not on: R.append(w)
        if w[0].endswith(']'): on=False
    return R
def lines(path,L,W):
    """L = the lines as written, W = the service's word clock: each line ends at the real silence nearest to where the clock says"""
    y,_=librosa.load(path,sr=16000); n=[len([w for w in re.sub(r'\[[^]]*\]',' ',l).split()]) for l in L]; W=speech(W); assert sum(n)==len(W),(path,sum(n),len(W)); G=gaps(y); k=0; cut=[]; R=[]
    e=env(y); 
    for i in range(len(L)-1):
        k+=n[i]; t0,t1=W[k-1][2],W[k][1]; lo,hi=int((t0-.22)*100),int((t1+.22)*100); seg=e[lo:hi]; s=np.convolve(seg,np.ones(5)/5,'same'); cut.append((lo+int(s[2:-2].argmin())+2)*.01)
    k=0; B=[0.]+cut+[len(y)/16000]
    for i,l in enumerate(L):
        a,b=B[i],B[i+1]; q=e[int(a*100):int(b*100)]; on=np.where(q>np.percentile(e,95)-32)[0]; a2,b2=a+max(0,on[0]-3)*.01,min(b,a+(on[-1]+8)*.01); w=[[x[0],max(0,x[1]-a2),max(.04,min(b2,x[2])-a2)] for x in W[k:k+n[i]]]; k+=n[i]
        if w[0][2]-w[0][1]<.12: 
            m=min(len(w)-1,1 if w[0][2]-w[0][1]>.02 else 1); w[0][1]=0.; end=w[m][2] if w[m][2]-w[m][1]>.12 else (w[m+1][1] if len(w)>m+1 else b2-a2); f=[max(1,len(z[0])) for z in w[:m+1]]; c=np.cumsum([0]+f)/sum(f)*end
            for z in range(m+1): w[z][1],w[z][2]=float(c[z]),float(c[z+1])
        yy=y[int(a2*16000):int(b2*16000)]; mo,ja,ac,pa=shapes(yy,[tuple(z) for z in w],FPS); R.append(dict(f=path,a=round(a2,3),b=round(b2,3),text=l,w=[[z[0],round(z[1],3),round(z[2],3)] for z in w],m=mo,j=ja,ac=ac))
    return R
rd=lambda p:[re.sub(r'\[[^]]*\]','',l).strip() for l in open(p).read().split('\n') if re.sub(r'\[[^]]*\]','',l).strip()]
def wj(p): d=json.load(open(p)); d=d['words'] if isinstance(d,dict) else d; return [(w['text'],w['start'],w['end']) if isinstance(w,dict) else tuple(w) for w in d]
if __name__=='__main__':
    for n in('sami_A','sami_B','sami_C','hamada','ragab','man','woman'):
        OUT[n]=lines(V+n+'.mp3',rd(V+(n.split('_')[0])+'.txt'),wj(V+n+'.json')); print(n,[round(float(r['b']-r['a']),2) for r in OUT[n]])
    C=['حمادة خد عربيتي الساعة سبعة.','قال لي… خمس دقايق وراجع.','قعدت أعِدّ.','تلتميّة.','تلتميّة… وواحد.','حمادة مات.','اتصلت بيه… أعزّيه في نفسه.','ردّ.']
    # the audition takes have clear silences: these are read off them; a line with a pause inside is given as two stretches of sound
    T=dict(A=('A_walid',[(0,1.87),(2.42,2.99,3.27,4.47),(5.48,6.18),(7.23,7.84),(9.53,10.5,11.16,11.83),(12.81,13.69),(14.53,15.31,15.88,16.7),(18.0,18.45)]),B=('B_hesham',[(0,1.81),(2.26,2.95,3.25,4.48),(5.4,6.13),(7.16,7.84),(8.91,9.84,10.44,11.1),(12.13,12.92),(13.72,14.5,15.1,15.85),(16.97,17.5)]),C=('C_essam',[(0,1.74),(2.17,2.81,3.03,4.13),(5.16,5.89),(6.8,7.37),(8.73,9.84,10.13,10.86),(11.78,12.51),(13.46,14.22,14.76,15.56),(16.88,17.34)]))
    for k,(f,Z) in T.items():
        y,_=librosa.load(A+f+'.mp3',sr=16000); R=[]
        for l,z in zip(C,Z):
            P=l.split('… ') if len(z)>2 else [l]; w=[]; a=max(0,z[0]-.03); b=min(len(y)/16000,z[-1]+.08)
            for p,(u,v) in zip(P,zip(z[::2],z[1::2])): q=p.split(); c=np.cumsum([0]+[max(1,len(x)) for x in q]); c=u-a+(v-u)*c/c[-1]; w+=[[x,round(float(c[i]),3),round(float(c[i+1]),3)] for i,x in enumerate(q)]
            m,j,ac,pa=shapes(y[int(a*16000):int(b*16000)],[tuple(x) for x in w],FPS); R.append(dict(f=A+f+'.mp3',a=round(a,3),b=round(b,3),text=l,w=w,m=m,j=j,ac=ac))
        OUT['count_'+k]=R; print('count_'+k,[round(r['b']-r['a'],2) for r in R])
    for k in 'ABC':                                                                       # two short lines recorded later: the question in the kitchen joke, and the walk's first words
        q=lines(V+'add_'+k+'.mp3',['إيه الصوت ده؟','نزلت أدوّر عليه.'],wj(V+'add_'+k+'.json')); OUT['sami_'+k].append(q[0]); OUT['count_'+k].append(q[1]); print('add_'+k,[round(float(r['b']-r['a']),2) for r in q])
    json.dump(OUT,open(V+'lines.json','w'),ensure_ascii=False,default=float)
