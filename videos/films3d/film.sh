#!/bin/bash
# film.sh FILM : picture (two halves), sound, final file, full-decode check and a contact sheet
cd "$(dirname "$0")"; L=/home/user/supakoto/r4/out; f=${1:?film}; D=$L/fin; mkdir -p $D; case $f in kintsugi|saya|garden|daruma) N=TAKAI;; *) N=SUPAKOTO;; esac
# every single frame for the fast moments, so no in-between has to be guessed
case $f in kintsugi) X=b:9-30;; daruma) X="b:6-24,36-54,64-80,88-104,110-124,128-158 d:4-54";; garden) X='b:0-108 c:4-26 d:0-168';; king) X="b:10-24,34-48,58-72,85-99,106-120 d:4-50";; domino) X="a:68-102 b:0-162 c:30-54";; match) X="b:8-45 d:4-40";; toy) X=d:30-84;; *) X=;; esac
[ -n "$X" ] && OMP_NUM_THREADS=4 /home/user/supakoto/r3/bv/bin/python ${f}3d.py extra $X > $D/$f.extra 2>&1
E=$(python3 $f.py end); H=$(python3 -c "print(round($E/2))"); O=$D/${N}_$f.mp4
export OMP_NUM_THREADS=2; nice -n 5 python3 $f.py $D/$f.1.mp4 0 $H > $D/$f.log 2>&1 & nice -n 5 python3 $f.py $D/$f.2.mp4 $H $E > $D/$f.log2 2>&1 & python3 $f.py sound $D/$f.wav; wait
printf "file '$D/$f.1.mp4'\nfile '$D/$f.2.mp4'\n" > $D/$f.txt
nice -n 5 ffmpeg -v error -y -f concat -safe 0 -i $D/$f.txt -i $D/$f.wav -map 0:v -map 1:a -c:v libx264 -preset medium -b:v 12M -maxrate 18M -bufsize 24M -pix_fmt yuv420p -af alimiter=limit=0.80:level=false:attack=2:release=60 -c:a aac -b:a 256k -shortest -movflags +faststart $O
echo "$f decode:[$(ffmpeg -v error -i $O -f null - 2>&1 | head -c 200)] $(ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -of csv=p=0 $O | tr '\n' ' ') $(du -h $O | cut -f1) $(ffmpeg -hide_banner -nostats -i $O -af ebur128=peak=true:framelog=quiet -vn -f null - 2>&1 | grep -E '^ +(I|Peak):' | tr -s ' ' | tr '\n' ' ')" > $D/$f.qc
ffmpeg -v error -y -i $O -vf "fps=1,scale=480:-1,tile=5x7" -frames:v 1 $D/$f.jpg; touch $D/$f.ready
