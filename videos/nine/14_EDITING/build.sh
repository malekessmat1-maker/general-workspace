#!/bin/bash
# build.sh NAME [v|h] [clean]: picture in three parts, sound, export, checks. Parts are overwritten, never deleted.
cd "$(dirname "$0")"; n=$1; export ASP=${2:-v}; [ -n "$3" ] && export CLEAN=1
s=${n}_$ASP${3:+_$3}; D=/home/user/nine/fin; Q=/home/user/nine/parts; mkdir -p $D $Q; E=$(python3 $n.py dur); export OMP_NUM_THREADS=1
P=(); : > $Q/$s.txt
for i in 0 1 2; do
  a=$(python3 -c "print(round($E*30/3*$i)/30)"); b=$(python3 -c "print(round($E*30/3*($i+1))/30)")
  python3 $n.py pic $a $b $Q/$s.$i.mp4 & P+=($!); echo "file '$Q/$s.$i.mp4'" >> $Q/$s.txt
done
[ $D/$n.wav -nt $n.py ] || python3 $n.py sound $D/$n.wav || { echo "$s SOUND FAILED"; exit 1; }
for p in ${P[@]}; do wait $p || { echo "$s FAILED"; exit 1; }; done
ffmpeg -v error -y -f concat -safe 0 -i $Q/$s.txt -i $D/$n.wav -map 0:v -map 1:a -c:v libx264 -preset medium -b:v 14M -maxrate 20M -bufsize 28M -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -af alimiter=limit=0.82:level=false -c:a aac -aac_pns 0 -aac_tns 0 -b:a 256k -shortest -movflags +faststart $D/$s.mp4 || exit 1
echo "$s errors:[$(ffmpeg -v error -i $D/$s.mp4 -f null - 2>&1 | head -c 200)] $(ffprobe -v error -show_entries stream=width,height,duration -of csv=p=0 $D/$s.mp4 | tr '\n' ' ') $(du -h $D/$s.mp4 | cut -f1) $(ffmpeg -hide_banner -nostats -i $D/$s.mp4 -af ebur128=peak=true:framelog=quiet -vn -f null - 2>&1 | grep -E '^ +(I|Peak):' | tr -s ' ' | tr '\n' ' ')" | tee $D/$s.qc
