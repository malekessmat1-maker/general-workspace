#!/bin/bash
# stills.sh FILM t1,t2,...   -> sheet at scratchpad/sk/FILM/sheet.jpg
F=$1; D=/tmp/claude-0/s/984406924327/scratchpad/sk/$F; mkdir -p $D; rm -f $D/s_*.jpg
cd "$(dirname "$0")" && STILLS=$2 python3 $F.py $D/s && python3 -c "
import cv2,glob,numpy as np
fs=sorted(glob.glob('$D/s_*.jpg')); ims=[cv2.resize(cv2.imread(f),(640,360)) for f in fs]
[cv2.putText(i,f.split('_')[-1][:-4],(6,350),0,0.6,(0,255,255),1) for i,f in zip(ims,fs)]
while len(ims)%3: ims.append(np.zeros_like(ims[0]))
cv2.imwrite('$D/sheet.jpg',np.vstack([np.hstack(ims[i:i+3]) for i in range(0,len(ims),3)]))"
