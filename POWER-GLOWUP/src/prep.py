# Builds the shared image library in /dev/shm/glow/lib (graded, normalised) + lib.json, and the POWER clip sequences in /dev/shm/glow/seq.
import os, json, glob, subprocess, csv
import numpy as np
from PIL import Image, ImageOps
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PF=ROOT+'/../POWER-LAUNCH-FILM/assets/portfolio/'
LIB='/dev/shm/glow/lib'; SEQ='/dev/shm/glow/seq'; os.makedirs(LIB,exist_ok=True); os.makedirs(SEQ,exist_ok=True)
# culled: people, posters with lettering, dull scans, interiors
DROP={'aic_10250','aic_11136','aic_14488','aic_14490','aic_38927','aic_63554','aic_64754','aic_795','aic_80215','aic_156538','aic_2158','aic_89786','aic_75957','aic_76077','aic_80192',
 'nasa_51b-01-007','nasa_61c-05-036','nasa_GRC-2020-C-01050','nasa_GRC-2020-C-01062','nasa_iss059e005614','nasa_E-24741','nasa_PIA03817','nasa_PIA13517','nasa_PIA10035','nasa_PIA07906','aic_45327','aic_45358','aic_100026','aic_15132','aic_196347','aic_210484'}
MOON={'nasa_201012210001HQ','nasa_GRC-2024-C-10128','nasa_GRC-2025-C-01605'}
def classify(a):
    b=np.concatenate([a[:6].reshape(-1,3),a[-6:].reshape(-1,3),a[:,:6].reshape(-1,3),a[:,-6:].reshape(-1,3)]).astype(float)
    m=b.mean(); s=b.std()
    return ('w' if m>205 and s<30 else 'k' if m<40 else 'g'), tuple(int(x) for x in b.mean(0))
def grade(im,bg):
    a=np.asarray(im.convert('RGB')).astype(np.float32)/255
    if bg=='w': a=np.clip((a-0.02)/0.9,0,1)            # lift paper/backdrop to clean white
    elif bg=='k': a=np.clip((a-0.05)/0.95,0,1)
    a=a*a*(3-2*a)*0.35+a*0.65                           # gentle S-curve, one shared contrast
    g=a.mean(2,keepdims=True); a=g+(a-g)*0.92           # slight desaturation for one look
    return Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8))
lib=[]
src={r['file']:r for r in csv.DictReader(open(ROOT+'/production/IMAGE-SOURCES.csv'))}
for f in sorted(glob.glob(ROOT+'/assets/img/*.jpg')):
    n=os.path.basename(f)[:-4]
    if n in DROP: continue
    try: im=ImageOps.exif_transpose(Image.open(f)).convert('RGB')
    except Exception: continue
    im.thumbnail((1600,1600)); a=np.asarray(im); bg,col=classify(a)
    grade(im,bg).save(f'{LIB}/{n}.jpg',quality=92)
    lib.append({'n':n,'kind':'moon' if n in MOON else 'ext','bg':bg,'col':col,'w':im.width,'h':im.height})
for f in sorted(glob.glob(ROOT+'/assets/3d/*.png')):
    n='3d_'+os.path.basename(f)[:-4]
    if 'crt' in n or 'stairs' in n: continue
    im=Image.open(f).convert('RGB'); bg='k' if n.endswith('_k') else 'w'
    im.save(f'{LIB}/{n}.jpg',quality=92); lib.append({'n':n,'kind':'3d','bg':bg,'col':(0,0,0) if bg=='k' else (255,255,255),'w':im.width,'h':im.height})
TAGS={'iman-edit':'EDITED BY POWER','iman-luxury':'EDITED BY POWER','robert-edit':'EDITED BY POWER','luke-edit':'SHORT FORM / POWER','level-complex':'MOTION / 3D','btb-ep2':'MOTION / POWER','stream-bg':'STREAM / POWER'}
PICK={'iman-edit':[1.2,4.5,9.6],'iman-luxury':[2.4,6.2,11.5],'robert-edit':[1.3,4.4,8.4,11.2],'luke-edit':[1.0,5.6,9.4],'level-complex':[1.3,7.5,10.2],'btb-ep2':[1.0,7.0,10.5],'stream-bg':[1.2,5.0]}
for clip,ts in PICK.items():
    for i,t in enumerate(ts):
        n=f'pw_{clip}_{i}'; subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',PF+clip+'.mp4','-frames:v','1','-q:v','2',f'{LIB}/{n}.jpg'])
        im=Image.open(f'{LIB}/{n}.jpg'); lib.append({'n':n,'kind':'power','bg':'full','col':(0,0,0),'w':im.width,'h':im.height,'tag':TAGS[clip]})
# breath sequences (30 fps, 32 frames): same moment raw vs POWER
for clip,ss in (('iman-raw',0.3),('iman-luxury',0.3),('level-complex',0.3),('robert-raw',2.0),('robert-edit',2.0)):
    os.makedirs(f'{SEQ}/{clip}',exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(ss),'-i',PF+clip+'.mp4','-vf','fps=30','-frames:v','40','-q:v','2',f'{SEQ}/{clip}/%03d.jpg'])
json.dump(lib,open('/dev/shm/glow/lib.json','w'))
from collections import Counter; print(len(lib), Counter(x['kind'] for x in lib), Counter(x['bg'] for x in lib))
