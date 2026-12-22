"""Textures for the 3D line-up: the height chart wall and one name board per suspect."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
F='/home/user/tools/takai-work-v7/fonts/'; OUT='/home/user/supakoto/r3/tex/'
IN='/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'
def ar(d,xy,s,sz,fill,font='Lalezar-Regular.ttf',anchor='mm'):
    d.text(xy,s,font=ImageFont.truetype(F+font,sz),fill=fill,direction='rtl',language='ar',anchor=anchor)
W,H=4096,2048   # 8 m x 4 m
rng=np.random.default_rng(1)
im=Image.new('RGB',(W,H),(176,178,172)); d=ImageDraw.Draw(im); m=512
for c in range(0,400,10):
    y=H-int(c/100*m); big=c%50==0
    d.line([(0,y),(W,y)],fill=(40,42,44) if big else (112,114,112),width=9 if big else 3)
    if big and c:
        for x in range(180,W,1180): d.text((x,y-14),str(c),font=ImageFont.truetype(IN,66),fill=(38,40,42),anchor='lb')
import cv2
a=np.asarray(im,np.float32)
n=sum(cv2.resize(rng.normal(0,1,(k,2*k)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)*g for k,g in((6,7),(24,5),(120,3),(900,3)))
a=np.clip(a+n[...,None],0,255); Image.fromarray(a.astype(np.uint8)).save(OUT+'wall.png')
for k,(n_ar,n_en,no) in dict(stone=('زلطة','PEBBLE','01'),key=('مفتاح','KEY','02'),ball=('كورة','FOOTBALL','03'),cart=('ترولي','TROLLEY','04')).items():
    im=Image.new('RGB',(1200,720),(14,14,15)); d=ImageDraw.Draw(im)
    d.rectangle([22,22,1177,697],outline=(225,225,220),width=6)
    d.text((70,96),'SUSPECT  '+no,font=ImageFont.truetype(IN,58),fill=(225,225,220),anchor='lm')
    d.text((1130,96),'15-2026',font=ImageFont.truetype(IN,58),fill=(225,225,220),anchor='rm')
    ar(d,(600,350),n_ar,300,(245,245,240))
    d.text((600,610),n_en,font=ImageFont.truetype(IN,76),fill=(200,200,196),anchor='mm')
    im.save(OUT+k+'.png')
