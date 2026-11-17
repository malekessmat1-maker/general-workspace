# v2 library: cull, cut objects out of their backdrops (rembg isnet-general-use), whiten paper prints, one grade.
# Output /dev/shm/glow/lib2/<n>.png (RGBA cut-outs) or .jpg, lib2.json. Also POWER clip snippets in /dev/shm/glow/seq2.
# Run with PYTHONPATH=/dev/shm/pyr U2NET_HOME=/dev/shm/u2net
import os, json, glob, subprocess, sys
import numpy as np
from PIL import Image, ImageOps, ImageFilter
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PF=ROOT+'/../POWER-LAUNCH-FILM/assets/portfolio/'
L2='/dev/shm/glow/lib2'; S2='/dev/shm/glow/seq2'; os.makedirs(L2,exist_ok=True); os.makedirs(S2,exist_ok=True)
ALL=json.load(open('/dev/shm/glow/allimg.json'))
# culled by eye from the contact sheets: people, readable text, logos/flags/insignia, paintings with figures, interiors, dull or low-res
DROPI={0,1,9,10,11,12,13,14,15,18,19,21,25,27,33,36,41,42,46,50,51,55,57,59,66,69,70,71,73,76,77,80,81,82,84,89,90,93,94,95,96,97,98,99,104,110,111,112,113,115,126,129,130,132,134,138,142,143,144,146,147,149,150,151,153,154,155,156,157,159,166,167,168,
 172,175,176,182,183,184,185,186,187,193,194,196,197,198,199,202,203,204,207,208,209,215,216,217,231,233,236,243,244,245,247,248,252,253,254,255,264,266,267,272,273,276,278,279,283,286,289,291,292,293,296,298,299,300,304,305,310,311,321,323,324,325,326}
MOON={'nasa_201012210001HQ','nasa_GRC-2024-C-10128','nasa_GRC-2025-C-01605'}
DARKMOON={'nasa_201012210002HQ','nasa_201012210003HQ'}
names=[n for i,n in enumerate(ALL) if i not in DROPI and n not in DARKMOON]
from rembg import new_session, remove
SES=new_session('isnet-general-use')
def border(a):
    b=np.concatenate([a[:8].reshape(-1,3),a[-8:].reshape(-1,3),a[:,:8].reshape(-1,3),a[:,-8:].reshape(-1,3)]).astype(float)
    return b.mean(0), b.std()
def grade(a, mode):
    a=a.astype(np.float32)/255
    if mode=='space': a=np.clip((a-0.04)/0.96,0,1)**1.08
    a=a*a*(3-2*a)*0.4+a*0.6
    g=a.mean(2,keepdims=True); a=g+(a-g)*0.9
    return (np.clip(a,0,1)*255).astype(np.uint8)
lib=[]; stat={}
only=sys.argv[1:]
for n in names:
    if only and n not in only: continue
    try: im=ImageOps.exif_transpose(Image.open(f'{ROOT}/assets/img/{n}.jpg')).convert('RGB')
    except Exception: continue
    if min(im.size)<420: stat['lowres']=stat.get('lowres',0)+1; continue
    im.thumbnail((1500,1500)); a=np.asarray(im); bm,bs=border(a); m=a.mean()
    sat=float((a.max(2).astype(int)-a.min(2)).mean())
    if n in MOON or (bm.mean()<38 and bs<30): mode='space'
    elif bs<34 and 55<bm.mean()<252 and (bm.max()-bm.min())<40: mode='cut'
    elif n.startswith('aic') and bm.mean()>150 and m>140: mode='paper'
    else: mode='photo'
    if mode=='photo' and n.startswith('aic') and bs<60: mode='cut'
    if mode=='photo' and m<45: stat['dark']=stat.get('dark',0)+1; continue
    if mode=='cut':
        rgba=remove(im,session=SES); al=np.asarray(rgba)[:,:,3].astype(np.float32)/255
        cov=al.mean(); edge=np.concatenate([al[:4].ravel(),al[-4:].ravel(),al[:,:4].ravel(),al[:,-4:].ravel()]).mean()
        if not (0.04<cov<0.85 and edge<0.10):
            mode='paper' if bm.mean()>200 else 'photo'
        else:
            ys,xs=np.where(al>0.5); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
            g=grade(np.asarray(im),mode); out=np.dstack([g,(al*255).astype(np.uint8)])[max(0,y0-6):y1+6,max(0,x0-6):x1+6]
            Image.fromarray(out,'RGBA').save(f'{L2}/{n}.png'); lib.append({'n':n,'mode':'cut','w':out.shape[1],'h':out.shape[0],'kind':'ext'})
            stat['cut']=stat.get('cut',0)+1; continue
    if mode=='paper':
        f=np.asarray(im).astype(np.float32); wb=np.percentile(f.reshape(-1,3),92,axis=0)
        f=np.clip(f/wb*255,0,255); f=np.clip((f-30)/(225-30),0,1)*255     # paper to white, ink to deep
        g=grade(f.astype(np.uint8),mode)
    else: g=grade(np.asarray(im),mode)
    Image.fromarray(g).save(f'{L2}/{n}.jpg',quality=92)
    lib.append({'n':n,'mode':mode,'w':im.width,'h':im.height,'kind':'moon' if n in MOON else 'ext'}); stat[mode]=stat.get(mode,0)+1
json.dump(lib,open('/dev/shm/glow/lib2.json','w')); print(len(lib),stat)
