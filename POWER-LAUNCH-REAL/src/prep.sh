#!/usr/bin/env bash
# Rebuild the RAM-disk media cache (wiped on container restart). Sources stay in ../POWER-LAUNCH-FILM.
set -euo pipefail
cd "$(dirname "$0")/.."
P=../POWER-LAUNCH-FILM/assets/portfolio
M=/dev/shm/pw/media; mkdir -p $M /dev/shm/pw/audio /dev/shm/tmp
for f in iman-raw iman-edit luke-raw robert-raw luke-edit luke-type3 luke-podcast podcast-neon eric-edmonds robert-doc iman-luxury level-medium level-complex mg-thumbnail-design chess-3d; do
  [ -f $M/$f.mp4 ] || cp $P/$f.mp4 $M/
done
# filmstrip thumbnails of the raw clip for the editor timeline (wide shot section, 2.3 s .. 12 s)
for i in $(seq 0 11); do t=$(python3 -c "print(2.3+$i*0.8)"); [ -f $M/fs$i.jpg ] || ffmpeg -v error -y -ss $t -i $P/iman-raw.mp4 -frames:v 1 -vf scale=192:-2 -q:v 4 $M/fs$i.jpg; done
[ -f $M/black.png ] || ffmpeg -v error -y -f lavfi -i color=c=black:s=64x36 -frames:v 1 $M/black.png
ln -sfn $M assets/media
ln -sfn /dev/shm/pw/audio assets/audio
echo prep ok
[ -f $M/freeze427.jpg ] || ffmpeg -v error -y -ss 4.27 -i $P/iman-raw.mp4 -frames:v 1 -q:v 2 $M/freeze427.jpg
[ -f $M/grain.png ] || ffmpeg -v error -y -f lavfi -i "color=c=gray:s=512x512" -vf "noise=alls=90:allf=u" -frames:v 1 $M/grain.png
