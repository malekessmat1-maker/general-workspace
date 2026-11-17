#!/usr/bin/env bash
# POWER clips as 30 fps frame folders for v2 (/dev/shm/glow/seq2); blurs the burned-in speaker name tag on level-complex.
cd "$(dirname "$0")/.."; PF=../POWER-LAUNCH-FILM/assets/portfolio
for c in iman-raw iman-edit iman-luxury level-complex robert-raw robert-edit luke-raw luke-edit btb-ep2 stream-bg; do
  [ -d /dev/shm/glow/seq2/$c ] && continue; mkdir -p /dev/shm/glow/seq2/$c
  ffmpeg -v error -y -i $PF/$c.mp4 -vf "fps=30,scale='min(1280,iw)':-2" -q:v 3 /dev/shm/glow/seq2/$c/%03d.jpg
  if [ $c = level-complex ]; then python3 -c "
from PIL import Image, ImageFilter; import glob
for f in glob.glob('/dev/shm/glow/seq2/level-complex/*.jpg'):
    im=Image.open(f); reg=im.crop((40,20,240,80)).filter(ImageFilter.GaussianBlur(14)); im.paste(reg.crop((20,10,180,50)),(60,30)); im.save(f,quality=92)"; fi
done
