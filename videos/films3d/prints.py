"""printed artwork for the props: the toy's backing card (two sizes of the same joke) and the domino faces"""
from PIL import Image, ImageDraw, ImageFont
import math, os
F='/home/user/tools/takai-work-v7/fonts/'; O='/home/user/supakoto/r4/tex/print/'; os.makedirs(O,exist_ok=True); IN='/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'
def ar(d,xy,t,font,size,fill,**k): d.text(xy,t,font=ImageFont.truetype(F+font,size),fill=fill,anchor='mm',direction='rtl',**k)
def en(d,xy,t,size,fill,sp=0):
    f=ImageFont.truetype(IN,size); w=sum(f.getlength(c)+sp for c in t)-sp; x=xy[0]-w/2
    for c in t: d.text((x,xy[1]),c,font=f,fill=fill,anchor='lm'); x+=f.getlength(c)+sp
def card(scale,out,age):
    W,H=2400,1600; im=Image.new('RGB',(W,H),(196,24,34)); d=ImageDraw.Draw(im); cx,cy=W/2,H*.685
    for i in range(36):
        a=i*math.pi/18; d.polygon([(cx,cy),(cx+3000*math.cos(a),cy+3000*math.sin(a)),(cx+3000*math.cos(a+math.pi/36),cy+3000*math.sin(a+math.pi/36))],fill=(214,40,44))
    d.ellipse([cx-960,cy-430,cx+960,cy+430],fill=(246,232,204)); d.ellipse([cx-920,cy-395,cx+920,cy+395],outline=(196,24,34),width=8)
    ar(d,(cx+6,257),'ممنوع اللمس','Lalezar-Regular.ttf',330,(90,6,12)); ar(d,(cx,245),'ممنوع اللمس','Lalezar-Regular.ttf',330,(250,238,212)); en(d,(cx,452),'DO NOT TOUCH',58,(250,238,212),26)
    d.rounded_rectangle([70,540,450,690],40,fill=(250,238,212)); en(d,(260,615),scale,104,(196,24,34),4); en(d,(W-290,615),age,60,(250,238,212),8)
    d.rounded_rectangle([W/2-150,40,W/2+150,92],26,fill=(20,4,6)); im.save(O+out)
card('1:64','card_toy.png','AGES 6+'); card('1:1','card_real.png','AGES 18+')
def tile(word,sub,i,big=False):
    W,H=900,1800; im=Image.new('RGB',(W,H),(17,17,19)); d=ImageDraw.Draw(im); c=(244,236,218); r=(200,28,44); d.rounded_rectangle([44,44,W-44,H-44],70,outline=(70,68,64),width=6); d.rectangle([150,H/2-7,W-150,H/2+7],fill=r)
    s=300; f=ImageFont.truetype(F+'Lalezar-Regular.ttf',s)
    while f.getlength(word,direction='rtl')>W-190: s-=10; f=ImageFont.truetype(F+'Lalezar-Regular.ttf',s)
    d.text((W/2,H*.27),word,font=f,fill=r if big else c,anchor='mm',direction='rtl'); en(d,(W/2,H*.425),sub,46,c,12)
    P={1:[(0,0)],2:[(-1,-1),(1,1)],3:[(-1,-1),(0,0),(1,1)],4:[(-1,-1),(1,1),(-1,1),(1,-1)],5:[(-1,-1),(1,1),(-1,1),(1,-1),(0,0)],6:[(-1,-1),(1,1),(-1,1),(1,-1),(-1,0),(1,0)]}
    for x,y in P[(i-1)%6+1]: X,Y=W/2+x*190,H*.735+y*210; d.ellipse([X-62,Y-62,X+62,Y+62],fill=r if big else c)
    im.save(O+f'tile{i}.png')
for i,(a,b) in enumerate([('حصاية','PEBBLE'),('مفتاح','KEY'),('ترولي','TROLLEY'),('رملة','SAND'),('شنطة','BAG'),('باب','DOOR'),('موتوسيكل','MOTORBIKE'),('شمس','SUN')],1): tile(a,b,i)
tile('خدش','SCRATCH',9,True)
