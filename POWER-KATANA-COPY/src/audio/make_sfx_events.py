# Editor-keyframe SFX events (times taken from the same word cues the animation uses), then the
# client's POWER SFX engine plans + renders the stem (shuffle bags, cooldowns, zero-overlap).
import json, re, os, subprocess, sys
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PACK='/home/user/general-workspace/POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'
s=open(ROOT+'/src/words.js').read()
W=json.loads(re.search(r'VO_WORDS=(.*?);\n',s).group(1)); L=json.loads(re.search(r'VO_LINES=(.*?);\n',s).group(1))
n=lambda x: re.sub(r"[^a-z0-9']","",x.lower())
def wt(w,after=0):
    for a,b,c in W:
        if a>=after-0.12 and n(c)==n(w): return a
    raise SystemExit('missing '+w)
def wend(w,after=0):
    for a,b,c in W:
        if a>=after-0.12 and n(c)==n(w): return b
E=[]
Ls=[l['start'] for l in L]
def ev(t,typ,why,**kw): E.append(dict(event_id='e%02d'%(len(E)+1),time_ms=int(round(t*1000)),type=typ,source='editor',visual_evidence=why,**kw))
ev(Ls[0],'retention_zoom','NO slams in from 1.6x scale',motion_graphic_type='type_1')
ev(wt('way!',Ls[0]),'type_switch','cut to light layout: WAY.',**{'from':'type_1','to':'type_2'})
ev(wt('Okay,'),'type_switch','cut to red OKAY, layout',**{'from':'type_2','to':'type_3'})
ev(Ls[2]-0.22,'camera_transition','OKAY. whips off screen left')
ev(wt('an',Ls[2]),'popup','editor timeline panel pops up',motion_graphic_type='type_1')
ev(wt('video?',Ls[2])+0.08,'caption','red slash strikes through the editor panel',color='crimson')
ev(wt('And',Ls[3]),'type_switch','cut to light AND BEFORE YOU ASK layout',**{'from':'type_1','to':'type_2'})
ev(wt('ask,'),'popup','question marks drop in',sequence_id='qm'); ev(wt('ask,')+0.42,'popup','second question mark drops',sequence_id='qm'); ev(wt('ask,')+1.0,'popup','outline question mark drops',sequence_id='qm')
ev(wt('no.',wt('uh,',Ls[3])),'retention_zoom','NO. slams on red',motion_graphic_type='type_3')
ev(wt('some',Ls[4])+0.05,'popup','template card pops',sequence_id='cards'); ev(wt('AI',Ls[4]),'popup','auto-edit card pops',sequence_id='cards'); ev(wt('template',Ls[4])+0.15,'popup','output card pops',sequence_id='cards')
ev(wend('edit.',Ls[4])+0.1,'caption','red X crushes the template pipeline',color='crimson')
ev(Ls[5]-0.3,'glitch_transition','flare line glitch into THIS IS')
ev(wt('power!',Ls[5]),'popup','POWER pill pops in with glow',motion_graphic_type='type_1')
ev(Ls[6],'camera_transition','tunnel fly-through')
ev(wt('what',Ls[6])+0.15,'popup','POWER brief card slides in',motion_graphic_type='type_2')
ev(wt('what',Ls[6])+0.45,'digital_typing','brief text types into the card')
ev(wt('power',wt('see,',Ls[6])),'retention_zoom','POWER pill punches in',motion_graphic_type='type_1')
ev(wt('turns',Ls[6])+0.1,'popup','video player pops up',motion_graphic_type='type_2')
ev(Ls[7]-0.22,'camera_transition','blur push out of THE VIDEO.')
ev(wt('send',Ls[7]),'digital_typing','SEND THE BRIEF: types on')
tB=wt('Make',Ls[8]); ev(tB-0.2,'popup','POWER brief box pops up',motion_graphic_type='type_1')
ev(tB,'digital_typing','brief prompt types in step with the VO')
tEnd=wend('video.',tB); ev(tEnd,'click','send button pressed (scales down)')
ev(tEnd+0.15,'glitch_transition','flash push-through into the send button')
tK=wt('Kinetic',tB); ev(tK,'type_switch','KINETIC TYPE on red',**{'from':'type_1','to':'type_3'})
ev(wt('morphing',tK),'type_switch','MORPHING SHAPES on black',**{'from':'type_3','to':'type_1'})
ev(wt('3D',tK),'type_switch','3D ELEMENTS on light + cube',**{'from':'type_1','to':'type_2'})
ev(wt('fluid',tK),'type_switch','CAMERA MOVES on black',**{'from':'type_2','to':'type_1'})
tN=wt('Now',tK); ev(tN-0.45,'camera_transition','whip pan off CAMERA MOVES')
ev(wt('the',tN),'type_switch','cut to light THE LETTERS',**{'from':'type_1','to':'type_2'})
ev(wt('Stretch.',tN),'retention_zoom','STRETCH letters stretch on red',motion_graphic_type='type_3')
tc=wt('camera.',wt('follow',tN)); ev(tc-0.15,'camera_transition','camera pans to follow CAMERA')
tA=wt('And',tc); ev(tA,'popup','red dial pops in',motion_graphic_type='type_1'); ev(tA+0.3,'digital_typing','and wait for the transition types on')
tAre=wt('Are',tA); ev(tAre-0.32,'glitch_transition','white slash wipe')
ev(wt('fucking',tAre),'popup','red starburst bursts in',motion_graphic_type='type_2')
ev(wt('me?',tAre),'retention_zoom','ME?! slams + starburst punch',motion_graphic_type='type_2')
ev(wt('me?',tAre)+0.7,'popup','red circle pops',motion_graphic_type='type_2')
tT=wt('Think',tAre); ev(tT-0.25,'type_switch','cut to grey grid THINK',**{'from':'type_2','to':'type_1'})
ev(wt('this',tT)-0.02,'click','cursor clicks THIS selection box')
ev(wt('the',wt('this',tT)),'digital_typing','the usual way types on')
tLa=wt('Layers,',tT); ev(tLa+0.05,'multi_popup','layer bars stack in',sequence_id='bars')
ev(wt('keyframes,',tLa),'type_switch','light KEYFRAMES panel',**{'from':'type_1','to':'type_2'})
ev(wt('graph',tLa),'type_switch','GRAPH EDITOR curve',**{'from':'type_2','to':'type_1'})
ev(wt('then,',tLa)+0.05,'type_switch','AND THEN THE... light',**{'from':'type_1','to':'type_2'})
ev(wt('render.',tLa),'type_switch','RENDER progress panel',**{'from':'type_2','to':'type_1'})
tHe=wt('Here?',tLa); ev(tHe,'retention_zoom','HERE? slams in tilted',motion_graphic_type='type_1')
ev(wt('Power.',tHe),'popup','POWER pill pops',motion_graphic_type='type_1')
tBr=wt('Brief.',tHe); ev(tBr,'popup','BRIEF line pops',sequence_id='bed'); ev(wt('Edit.',tBr),'popup','EDIT line pops',sequence_id='bed'); ev(wt('Deliver.',tBr),'popup','DELIVER line pops',sequence_id='bed')
tAv=wt('And',tBr); ev(tAv-0.3,'camera_transition','zoom-blur push out of the list')
ev(wt('Yeah!',tAv),'type_switch','YEAH. on red',**{'from':'type_1','to':'type_3'})
tF=wt('From',tAv); ev(wt('idea',tF),'popup','idea bulb pops',motion_graphic_type='type_1'); ev(wt('to',wt('idea',tF)),'popup','final frame card slides in',motion_graphic_type='type_2')
ev(wt('Made',tF),'type_switch','MADE BY POWER. on red',**{'from':'type_1','to':'type_3'})
tFu=wt('Fuck!',tF); ev(tFu-0.35,'camera_transition','zoom-blur into FUUUUUCK')
tOut=Ls[23]; tC0=tFu+0.85
f=0;sch=[]
NW=19
for i in range(NW): d=max(2,round(5-(i/(NW-1))*3.4)); sch.append(f); f+=d
strobeEnd=tC0+f/30; tSlam=strobeEnd+0.1
ev(tC0,'glitch_transition','strobe recap of key words starts (hard cuts every 2-5 frames)')
ev(tC0+0.75,'multi_popup','strobe words fire faster',sequence_id='strobe')
ev(tSlam,'retention_zoom','white flash + POWER pill slams in huge with shockwave ring',motion_graphic_type='type_1')
ev(tSlam+0.4,'popup','PREMIUM CONTENT PRODUCTION pops under the pill',motion_graphic_type='type_1')
ev(tOut-0.3,'camera_transition','zoom-blur push out of the climax into the CTA')
t3=wt('Comment',tOut); ev(t3,'popup','Comment POWER bubble pops',motion_graphic_type='type_1')
t4=wt('Or',t3); ev(t4,'retention_zoom','LINK IN BIO punches in',motion_graphic_type='type_1')
ev(W[-1][1]-0.1,'popup','POWER end card resolves',motion_graphic_type='type_1')
E.sort(key=lambda e:e['time_ms'])
for i,e in enumerate(E): e['event_id']='e%02d'%(i+1)
P=ROOT+'/production'
DURMS=int(json.loads(re.search(r'FILM_DUR=([0-9.]+)',s).group(1))*1000) if False else int(float(re.search(r'FILM_DUR=([0-9.]+)',s).group(1))*1000)
json.dump(dict(duration_ms=DURMS,fps=30,events=E),open(P+'/sfx_events-v2.json','w'),indent=1)
r=subprocess.run([sys.executable,PACK+'/engine/plan_and_render.py','--events',P+'/sfx_events-v2.json','--plan',P+'/sfx_plan-v2.json','--stem','/dev/shm/work/sfx_stem.wav','--duration-ms',str(DURMS),'--seed','7','--max-in-10s','12'],capture_output=True,text=True)
print(r.stdout[-1500:],r.stderr[-1500:])
