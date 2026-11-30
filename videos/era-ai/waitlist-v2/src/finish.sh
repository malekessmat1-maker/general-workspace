#!/bin/bash
# encode + QC one film whose frames are rendered (render.sh steps 7-8). usage: finish.sh A|B|C|D
set -e; cd "$(dirname "$0")"; F=$1; WORK=/home/user/tools/era-v2-work; PY=$WORK/venv-vs/bin/python
declare -A NAME=([A]=ERA-V2-A-CREATOR-POV [B]=ERA-V2-B-ERA-SPEAKS [C]=ERA-V2-C-OLD-VS-ERA [D]=ERA-V2-D-VIEWERS-CHALLENGE)
OUT=../exports/${NAME[$F]}.mp4
ffmpeg -v error -y -framerate 30 -i $WORK/$F/out/%05d.jpg -i $WORK/$F/mix.wav -c:v libx264 -preset slow -crf 20 -maxrate 3200k -bufsize 6400k -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $OUT
python3 qc.py $OUT ${QS:-14}; $PY caption_check.py $F $OUT
