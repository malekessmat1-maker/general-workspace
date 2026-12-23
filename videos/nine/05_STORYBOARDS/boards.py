"""boards.py NAME...: one sheet per film, twelve key frames with timecode and what happens. Pictures go to /home/user/nine/boards (never into git)."""
import sys, os, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
F='/home/user/nine/fin/'; O='/home/user/nine/boards/'; os.makedirs(O,exist_ok=True); FT=os.environ.get('FT','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
B={
'people':('SUPAKOTO 3 · The people you love',[(1.2,'The report types itself. Victim: your car'),(3.2,'Exhibit 1. Dad\'s tea, still hot'),(6.0,'The ring it left, measured'),(8.2,'Exhibit 2. Mum\'s suitcase, back from Umrah'),(12.1,'The scuff, measured'),(13.6,'Exhibit 3. The nephew\'s bicycle'),(15.6,'"Uncle, look! No hands!"'),(18.6,'Exhibit 4. The fiancée\'s nails'),(22.6,'The board. None of them meant it'),(26.4,'So who do you shout at?'),(28.4,'One line of light. The marks go'),(31.9,'Case closed')]),
'dirt':('SUPAKOTO 2 · Please be dirt',[(.8,'His car. He walks round it, as always'),(2.3,'"What\'s that?"'),(4.0,'"No, no. That\'s dirt"'),(7.0,'A blow of breath'),(9.0,'A wet thumb'),(11.5,'"Slightly dried-on dirt"'),(14.5,'Phone torch. The prayer'),(17.0,'It is not dirt'),(19.0,'A little sun'),(21.5,'The scratch closes'),(24.5,'"Didn\'t I tell you it was dirt?"'),(26.7,'It wasn\'t dirt')]),
'mistake':('SUPAKOTO 4 · Find it',[(1.0,'You have ten seconds'),(2.8,'Something here is ours'),(4.5,'The glass starts searching'),(6.5,'Bonnet. Nothing'),(8.6,'Wheel. Nothing'),(10.4,'Closer'),(12.6,'Closest. Still nothing'),(14.6,'Give up?'),(16.8,'The whole car is wearing film'),(18.9,'And this one'),(20.4,'And this one'),(22.6,'If you can see it, we failed')]),
'sound':('TAKAI 2 · [Sound]',[(.3,'3 am. Why are you awake?'),(2.2,'[silence]'),(4.2,'[a motorbike, squeezing past]'),(7.6,'[a football]'),(10.6,'[keys, walking past]'),(13.6,'[a car door, next to yours]'),(16.6,'[a cat jumped. On what?]'),(20.2,'[you, on the balcony. Third time]'),(23.6,'The gold line'),(26.4,'The same kids. It barely moves'),(29.2,'The same door'),(31.8,'[snoring]')]),
'fabrika':('TAKAI 4 · Factory paint',[(1.6,'"A small scratch"'),(4.0,'"...on the door". Deleted'),(7.2,'"...barely worth mentioning". Deleted'),(10.4,'"A touch of paint". Deleted'),(12.2,'"...that\'s all". Deleted'),(15.4,'"One lady owner, a doctor". Deleted'),(18.8,'"The scratch is only in the film"'),(21.0,'It peels, and takes the scratch with it'),(22.8,'The paint was never touched'),(25.8,'"Factory paint"'),(27.8,'Posted'),(30.8,'"Final price, boss?"')]),
'distance':('TAKAI 3 · The distance',[(1.8,'Stuck behind a lorry'),(3.9,'It lets go'),(5.4,'40 metres. You\'ve seen it'),(8.2,'22 metres. You brake, as if it will notice'),(11.2,'10 metres. You duck'),(14.4,'3 metres'),(17.8,'30 centimetres'),(21.6,'3 centimetres'),(24.6,'Closer than you ever look'),(26.8,'0.27 millimetres'),(29.8,'You can open your eyes'),(33.8,'The last 0.27 mm is on us')]),
'covered':('TAKAI 1 · Hidden',[(1.8,'The remote. In a bag'),(5.2,'The salon. Under a sheet'),(8.4,'Expecting guests since 2013'),(11.6,'The cabinet. For looking at only'),(15.4,'The car. Under a cover'),(18.2,'We cover what we love'),(20.6,'to keep it safe'),(22.2,'and we forget'),(24.4,'we bought it to look at it'),(25.6,'The cover goes'),(27.4,'Somebody finds the switch'),(30.8,'Protection you can\'t see')]),
'ask':('SUPAKOTO 1 · He asks about the car',[(3.7,'Day one. "How\'s the car?"'),(7.7,'August. "Don\'t park it in the sun"'),(15.0,'Rain. "Drive slowly"'),(18.6,'Night. "Did you get home?"'),(20.6,'"Thank God"'),(22.4,'"No, I was awake"'),(24.0,'"Just checking on the car"'),(26.4,'"Did you wash it?"'),(28.2,'"Did you eat?"'),(32.4,'"Is the car okay?"'),(35.6,'"And you?"'),(39.0,'The car is fine')])}
def board(n):
    t,L=B[n]; c=cv2.VideoCapture(f'{F}{n}_v.mp4'); w,h,g,cap,top=300,533,22,92,130; W=6*w+7*g; H=top+2*(h+cap)+g; im=Image.new('RGB',(W,H),(17,18,20)); d=ImageDraw.Draw(im); f=lambda s:ImageFont.truetype(FT,s); d.text((g,38),t,font=f(38),fill=(240,238,232))
    for i,(s,x) in enumerate(L):
        c.set(cv2.CAP_PROP_POS_MSEC,s*1000); ok,a=c.read()
        if not ok: continue
        X=g+(i%6)*(w+g); Y=top+(i//6)*(h+cap); im.paste(Image.fromarray(cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA)[...,::-1]),(X,Y)); d.text((X,Y+h+10),f'{int(s//60)}:{s%60:04.1f}',font=f(16),fill=(236,186,92)); y=Y+h+32; ln=''
        for q in x.split():
            if d.textlength(ln+q,font=f(17))>w: d.text((X,y),ln,font=f(17),fill=(214,213,208)); y+=21; ln=''
            ln+=q+' '
        d.text((X,y),ln,font=f(17),fill=(214,213,208))
    im.save(f'{O}{n}.jpg',quality=90); print(n,im.size)
if __name__=='__main__': [board(n) for n in sys.argv[1:] or B if os.path.exists(f'{F}{n}_v.mp4')]
