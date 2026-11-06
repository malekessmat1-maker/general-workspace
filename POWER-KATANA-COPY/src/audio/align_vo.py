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
out=np.zeros(int(TOTAL*SR)+SR,np.float32)
rows=[];cursor=0.0
for l,(a0,a1) in zip(segs,cuts):
    ref=l[0]; lead=l[2]-a0  # place word onset (l[2]) at ref start
    place=max(ref-lead, cursor+0.04)
    seg=x[int(a0*SR):int(a1*SR)].copy(); n=len(seg); f=int(0.006*SR)
    seg[:f]*=np.linspace(0,1,f); seg[-f:]*=np.linspace(1,0,f)
    i=int(place*SR); out[i:i+n]+=seg
    on=place+lead; cursor=place+n/SR
    rows.append(dict(ref=ref,ref_text=l[1],power=l[4] if l[4]!="(same)" else l[1],vo_src=[round(a0,3),round(a1,3)],start=round(on,3),end=round(place+(l[3]-a0)+0.0,3),shift=round(on-ref,3)))
out=out[:int(TOTAL*SR)]
import wave
st=np.stack([out,out],1); st=np.clip(st,-1,1)
with wave.open('/dev/shm/work/vo-placed.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((st*32767).astype('<i2').tobytes())
json.dump(rows,open(P+'/vo-placement.json','w'),indent=1)
for r in rows: print(f"{r['ref']:6.2f} -> {r['start']:6.2f} ({r['shift']:+.2f})  end {r['end']:6.2f}  {r['power']}")
# placed word timeline for the animation (output-time)
W=[l.strip().split('\t') for l in open(P+'/vo-words.tsv') if l.strip()]
W=[(float(a),float(b),c) for a,b,c in W]
words=[]
for l,r in zip(segs,rows):
    off=r['start']-l[2]
    for a,b,c in W:
        if a>=l[2]-0.08 and a<l[3]-0.02: words.append([round(a+off,3),round(b+off,3),c])
# "Brief." is missing from the transcript: its onset is 45.12 s in the VO
words.append([58.62,59.0,"Brief."]); words.sort()
open(os.path.join(ROOT,'src','words.js'),'w').write('window.VO_WORDS='+json.dumps(words)+';\nwindow.VO_LINES='+json.dumps(rows)+';\n')
