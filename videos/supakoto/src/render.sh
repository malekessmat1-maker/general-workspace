#!/bin/bash
# render.sh FILM END MUSIC_SPEC   (MUSIC_SPEC: an ffmpeg filter graph producing [a] from input 1.. , see films)
# usage: render.sh twins 37 "music.mp3" OFFSET
set -e
F=$1; END=$2; MUS=$3; OFF=$4
cd "$(dirname "$0")"
O=/home/user/supakoto/out/$F; mkdir -p $O
a=$(python3 -c "print(round($END/3,2))"); b=$(python3 -c "print(round(2*$END/3,2))")
python3 $F.py $O/c1.mp4 0 $a > $O/l1 2>&1 & python3 $F.py $O/c2.mp4 $a $b > $O/l2 2>&1 & python3 $F.py $O/c3.mp4 $b $END > $O/l3 2>&1 & wait
printf "file c1.mp4\nfile c2.mp4\nfile c3.mp4\n" > $O/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $O/list.txt -c copy $O/video.mp4
if [ -n "$MUS" ]; then
  ffmpeg -v error -y -ss $OFF -i "$MUS" -t $END -af "loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.6,afade=t=out:st=$(python3 -c "print($END-1.6)"):d=1.6" -ar 48000 $O/music.wav
fi
ffmpeg -v error -y -i $O/video.mp4 -i $O/music.wav -map 0:v -map 1:a -c:v libx264 -preset slow -b:v 12M -maxrate 14M -bufsize 24M -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart $O/final.mp4
echo done $O/final.mp4
