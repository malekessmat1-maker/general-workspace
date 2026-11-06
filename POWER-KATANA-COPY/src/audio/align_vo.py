# Split the POWER VO into script lines and place each at the matching reference line's start time.
import subprocess, numpy as np, json, os
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P=os.path.join(ROOT,'production')
SR=48000; TOTAL=95.4
a=subprocess.run(['ffmpeg','-v','error','-i',P+'/vo/POWER-VO-full.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout
x=np.frombuffer(a,np.float32).copy()
# (ref start, ref text, vo seg start, vo seg end, power text)  vo times from production/vo-words.tsv
L=[(0.80,"No fucking way!",0.00,1.52,"No fucking way!"),
(3.56,"Okay, okay.",2.22,3.28,"Okay, okay."),
(5.42,"Like, can you believe ... After Effects for this video?",3.62,7.08,"Like, can you believe that I did not even touch an editing app for this video?"),
(10.36,"And before you ask, uh, no.",7.52,9.14,"And before you ask, uh, no."),
(13.60,"This isn't an MCP controlling After Effects.",9.44,11.46,"This isn't some AI template doing the edit."),
(16.90,"This is Higgsfield Katana!",11.84,12.80,"This is POWER!"),
(19.58,"So, you tell Claude ... into the animation.",13.26,16.84,"So you tell us what you want to see, and POWER turns that into the video."),
(24.98,"That's it. All you need is to write.",17.20,19.36,"That's it! All you need is to send the brief."),
(27.08,"Create a 15 second cinematic animation.",19.96,22.34,"Make a 15 second cinematic launch video."),
(31.12,"Kinetic type, morphing shapes, 3D elements, fluid camera moves.",22.88,26.86,"(same)"),
(36.24,"Now, watch the letters.",27.30,28.34,"(same)"),
(38.22,"Stretch.",28.40,29.18,"(same)"),
(39.62,"Hmm, follow that camera.",29.90,31.22,"(same)"),
(41.80,"And wait for the transition.",31.76,32.98,"(same)"),
(43.78,"Are you fucking kidding me?",33.48,34.90,"(same)"),
(46.64,"Ugh.",None,None,"(not in POWER VO take)"),
(48.12,"Think about making this the usual way.",35.56,37.90,"(same)"),
(50.72,"Layers, keyframes, graph editor, and then, ugh, the render.",38.46,42.82,"(same)"),
(56.02,"Here? Katana.",43.56,44.58,"Here? POWER."),
(58.62,"Prompt. Generate. Render.",45.12,46.95,"Brief. Edit. Deliver."),
(61.22,"And this video?",47.20,47.76,"(same)"),
(62.60,"Yeah.",48.20,48.46,"(same)"),
(63.56,"From the first idea ... made with one prompt.",48.80,51.84,"From the first idea to the final frame. Made by POWER."),
(68.70,"Fuck!",52.28,52.62,"(same)"),
(86.02,"That's it for this video.",53.28,54.24,"(same)"),
(86.44,"Want to set it up?",54.60,55.48,"Want this for your brand?"),
(87.20,"Comment Katana, and I'll send you the link.",55.82,57.52,"Comment POWER and I'll send you the link."),
(89.06,"Plus, a 3-day free trial for new users.",57.52,58.98,"Or just hit the link in bio."),
]
fr=int(SR*0.01); env=np.sqrt(np.convolve(x**2,np.ones(fr)/fr,'same'))
def tmin(t0,t1):
    i0,i1=int(t0*SR),int(t1*SR)
    if i1<=i0: return t0
    return (i0+int(np.argmin(env[i0:i1])))/SR
segs=[l for l in L if l[2] is not None]
# refine "Brief" onset: first energy rise after 'POWER.' end
cuts=[]
for i,l in enumerate(segs):
    s,e=l[2],l[3]
    prev_e=segs[i-1][3] if i else 0
    nxt_s=segs[i+1][2] if i+1<len(segs) else len(x)/SR
    a0= max(0,s-0.12) if i==0 else tmin(max(prev_e,s-0.35),s+0.02)
    a1= min(len(x)/SR,e+0.25) if i+1==len(segs) else tmin(e-0.02,min(nxt_s,e+0.35))
    cuts.append((a0,a1))
# ---- v2: tight placement. Trim internal pauses > 0.35 s to 0.2 s, place lines back to back.
thr=np.max(env)*10**(-42/20)
GAP={1:0.33,5:0.36,14:0.37,17:0.35,22:0.30}   # beat hits; default 0.18
CLIMAX=5.0   # climax (strobe recap + POWER slam) between "Fuck!" and "That's it for this video"
pieces=[];rows=[];maps=[];cursor=0.45;prev_end=None
for idx,(l,(a0,a1)) in enumerate(zip(segs,cuts)):
    i0,i1=int(a0*SR),int(a1*SR); e=env[i0:i1]; loud=e>thr
    on=np.argmax(loud); off=len(loud)-np.argmax(loud[::-1])
    s0=max(0,on-int(0.05*SR)); s1=min(len(e),off+int(0.12*SR))
    # internal silences
    keep=[];j=s0;k=s0
    hop=int(0.01*SR); q=np.array([loud[x:x+hop].any() for x in range(s0,s1,hop)])
    runs=[];st=None
    for n_,v in enumerate(q):
        if not v and st is None: st=n_
        if v and st is not None: runs.append((st,n_)); st=None
    segm=[];cur=s0
    for (u,v) in runs:
        if (v-u)*0.01>0.35:
            cs=s0+u*hop+int(0.10*SR); ce=s0+v*hop-int(0.10*SR)
            segm.append((cur,cs)); cur=ce
    segm.append((cur,s1))
    gap=CLIMAX if idx==23 else GAP.get(idx,0.18)
    place=cursor if prev_end is None else prev_end+gap
    # piecewise map: source time -> output time
    mp=[];o=place
    for (u,v) in segm: mp.append((a0+u/SR,a0+v/SR,o)); o+=(v-u)/SR
    audio=np.concatenate([x[i0+u:i0+v] for (u,v) in segm]).copy(); f=int(0.006*SR)
    audio[:f]*=np.linspace(0,1,f); audio[-f:]*=np.linspace(1,0,f)
    pieces.append((place,audio)); maps.append(mp)
    content_on=place+ (on-s0)/SR
    rows.append(dict(ref=l[0],ref_text=l[1],power=l[4] if l[4]!="(same)" else l[1],vo_src=[round(a0+s0/SR,3),round(a0+s1/SR,3)],start=round(content_on,3),end=round(o-0.12+0.0,3),gap_before=None if prev_end is None else round(content_on-prev_end,3),cuts=len(segm)-1))
    prev_end=o-0.12+0.0 if True else o
    prev_end=place+len(audio)/SR-0.12
DUR=round(prev_end+0.12+0.7,2)
TOTAL=DUR
out=np.zeros(int(TOTAL*SR)+SR,np.float32)
for place,a in pieces: i=int(place*SR); out[i:i+len(a)]+=a
def mapt(t,mp):
    for (u,v,o) in mp:
        if t<u: return o
        if t<=v: return o+(t-u)
    u,v,o=mp[-1]; return o+(v-u)
out=out[:int(TOTAL*SR)]
import wave
st=np.stack([out,out],1); st=np.clip(st,-1,1)
with wave.open('/dev/shm/work/vo-placed.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((st*32767).astype('<i2').tobytes())
json.dump(rows,open(P+'/vo-placement-v2.json','w'),indent=1)
for r in rows: print(f"{r['ref']:6.2f} -> {r['start']:6.2f} gap {r['gap_before']}  end {r['end']:6.2f} cuts {r['cuts']} {r['power']}")
print('DUR',DUR)
# placed word timeline for the animation (output-time)
W=[l.strip().split('\t') for l in open(P+'/vo-words.tsv') if l.strip()]
W=[(float(a),float(b),c) for a,b,c in W]
words=[]
for l,r,mp in zip(segs,rows,maps):
    for a,b,c in W:
        if a>=l[2]-0.08 and a<l[3]-0.02: words.append([round(mapt(a,mp),3),round(mapt(b,mp),3),c])
# "Brief." is missing from the transcript: its onset is 45.12 s in the VO
words.append([round(mapt(45.12,maps[18]),3),round(mapt(45.4,maps[18]),3),"Brief."]); words.sort()
open(os.path.join(ROOT,'src','words.js'),'w').write('window.VO_WORDS='+json.dumps(words)+';\nwindow.VO_LINES='+json.dumps(rows)+';\nwindow.FILM_DUR='+str(DUR)+';\n')

import re as _re
h=open(os.path.join(ROOT,'index.html')).read()
h=_re.sub(r'data-duration="[0-9.]+"','data-duration="%s"'%DUR,h)
open(os.path.join(ROOT,'index.html'),'w').write(h)
