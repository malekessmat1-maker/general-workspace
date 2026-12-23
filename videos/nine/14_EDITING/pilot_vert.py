"""the vertical excerpt, 1080x1920: a comic page with one living panel. The panel is the film's own pixels, never enlarged.
VOICE=A python3 pilot_vert.py pic A B out.mp4 | sound IN.wav OUT.wav | dur | shot t,t"""
import os
import sys; ARG=sys.argv[1:]; sys.argv=['x','none']
import pilot as P; from pilot import *
VW,VH=1080,1920; PY=360           # the panel: 1080 x 1080, from y=360, so captions stay above the app's own buttons
sec=lambda n:float(ST[idx(n)]); A0=sec('s08'); A1=sec('s13'); END=2.6; VD=round((A1-A0+END)*30)/30
SP=SEL[idx('s12')]; HB=SP['say'][0][0]                                                    # when he speaks again in the split
def camx(t):
    """which square of the wide frame we look at"""
    n=name(int(np.searchsorted(ST,t+1e-6,'right')-1))
    if n.startswith('s11'):
        u=t-sec('s11'); return 900-150*ease((u-3.6)/.6)+150*ease((u-6.6)/.6)
    if n.startswith('s12'): u=t-sec('s12'); return 1380-840*ease((u-HB+.42)/.34)
    return 960
_pg={}
def page():
    if 'p' not in _pg:
        im=cv2.resize(paper(0),(VW*2,VH),interpolation=cv2.INTER_AREA)[:,:VW].copy(); m=np.zeros((VH,VW),np.float32); cv2.circle(m,(VW//2,PY+30),350,1,-1,cv2.LINE_AA); m[PY:]=0; im=(im*(1-m[...,None])+np.array(RED,np.float32)*m[...,None]).astype(np.uint8)
        for x,y,z,c in(('قال لي',112,104,PAPER),('خمس دقايق',252,190,PAPER)): im=put(im,x,VW//2,y,z,c,INK)
        im[PY-9:PY+1089]=INK; _pg['p']=im
    return _pg['p']
def put(im,x,cx,cy,z,col,ol=None,font=RUQ,wide=960):
    a=np.pad(eng.txt(x,font,int(eng.fit(x,font,z,wide))),24); h,w=a.shape; x0,y0=int(cx-w/2),int(cy-h/2); u0,u1=max(0,-x0),min(w,VW-x0); v0,v1=max(0,-y0),min(h,VH-y0); a=a[v0:v1,u0:u1]; x0,y0=max(0,x0),max(0,y0); h=v1-v0; r=im[y0:y0+h,x0:x0+a.shape[1]].astype(np.float32); im=im.copy()
    if ol is not None: o=np.clip(cv2.GaussianBlur(cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23))),(0,0),1.),0,1)[...,None]; r=r*(1-o)+np.array(ol,np.float32)*o
    im[y0:y0+h,x0:x0+a.shape[1]]=np.clip(r*(1-a[...,None])+np.array(col,np.float32)*a[...,None],0,255).astype(np.uint8); return im
def two(x):
    """a long line is broken once, near its middle"""
    w=x.split(' ')
    if len(x)<24: return [x]
    k=min(range(1,len(w)),key=lambda i:abs(len(' '.join(w[:i]))-len(' '.join(w[i:])))-(12 if w[i-1][-1] in '!؟.،…' else 0)); return [' '.join(w[:k]),' '.join(w[k:])]
def vframe(t):
    g=t+A0
    if g>=A1-1e-4:
        u=t-(A1-A0); im=cv2.resize(paper(0),(VW*2,VH),interpolation=cv2.INTER_AREA)[:,:VW].copy(); m=np.zeros((VH,VW),np.float32); cv2.circle(m,(VW//2,840),int(430*(.86+.14*out(u/.25))),1,-1,cv2.LINE_AA); im=(im*(1-m[...,None])+np.array(RED,np.float32)*m[...,None]).astype(np.uint8); I=Ink(VW,VH,int(t*7)%3,.8)
        S=S_(yaw=0.,eo=(.55,.55) if int(u*15)%31>2 else (.02,.02),L=(75,470,115),R=(-75,470,115),hl='flat',hr_='flat')
        with I.push(VW/2,1905,0,1.22): draw(I,S)
        im=over(im,I.a); return put(im,'سامي راي',VW//2,250,250,INK) if u>.18 else im
    im=page().copy(); x=int(np.clip(camx(g),540,W-540)); im[PY:PY+1080]=P.frame(g,False)[:,x-540:x+540]
    x=P.capat(g)
    if x:
        L_=two(x)
        for i,q in enumerate(L_): im=put(im,q,VW//2,1545+24*(len(L_)-1)+(i-(len(L_)-1)/2)*104,90,INK,None,ARB,980)
    return im
if ARG[0]=='dur': print(VD)
elif ARG[0]=='shot': R=[cv2.resize(vframe(float(q)),(432,768),interpolation=cv2.INTER_AREA) for q in ARG[1].split(',')]; cv2.imwrite('/tmp/claude-0/s/984406924327/scratchpad/vt.jpg',np.hstack(R))
elif ARG[0]=='pic':
    import subprocess; a,b=(round(float(q)*30) for q in ARG[1:3]); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{VW}x{VH}','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','13','-pix_fmt','yuv420p',ARG[3]],stdin=subprocess.PIPE)
    for i in range(a,min(b,round(VD*30))): p.stdin.write(vframe(i/30).tobytes())
    p.stdin.close(); sys.exit(p.wait())
elif ARG[0]=='sound':
    import scipy.io.wavfile as wf, band as B; sr,x=wf.read(ARG[1]); x=x.astype(np.float32)/32768; x=x[int(A0*sr):int(A1*sr)]; e=int(.12*sr); x[-e:]*=np.linspace(1,0,e)[:,None]; x[:480]*=np.linspace(0,1,480)[:,None]; T=B.title(); T=T if T.ndim==2 else np.c_[T,T]; n=int(END*sr); q=np.zeros((n,2),np.float32); T=T[:n]; q[:len(T)]=T; q*=.35/max(1e-6,np.abs(q).max()); f=int(.5*sr); q[-f:]*=np.linspace(1,0,f)[:,None]; y=np.r_[x,q]
    import subprocess as sp,re                                                             # a quiet stretch of the episode still has to stand on its own: same loudness as the film
    wf.write(ARG[2]+'.t.wav',sr,(np.clip(y,-1,1)*32767).astype(np.int16)); I=float(re.findall(r'I:\s+(-?[\d.]+) LUFS',sp.run(['ffmpeg','-hide_banner','-nostats','-i',ARG[2]+'.t.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr)[-1])
    sp.run(['ffmpeg','-v','error','-y','-i',ARG[2]+'.t.wav','-af',f'volume={-15-I+.3:.2f}dB,alimiter=limit=0.85:attack=4:release=80:level=false','-ar',str(sr),'-c:a','pcm_s16le',ARG[2]],check=True); os.remove(ARG[2]+'.t.wav')
