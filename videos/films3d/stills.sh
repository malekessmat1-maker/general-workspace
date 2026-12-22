#!/bin/bash
# stills.sh FILM t1,t2,... -> $L/FILM_comp.jpg
cd "$(dirname "$0")"; L=/home/user/supakoto/r4/out; D=$L/_st/$1; mkdir -p $D; rm -f $D/*; STILLS=$2 python3 $1.py $D/s && python3 - $D $L/$1_comp.jpg <<'P'
import cv2,glob,numpy as np,sys
I=[cv2.resize(cv2.imread(f),(960,540)) for f in sorted(glob.glob(sys.argv[1]+'/s_*.jpg'))]
while len(I)%2: I.append(I[0]*0)
cv2.imwrite(sys.argv[2],np.vstack([np.hstack(I[i:i+2]) for i in range(0,len(I),2)]))
P
