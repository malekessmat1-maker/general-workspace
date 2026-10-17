#!/usr/bin/env bash
# Builds the twist's "real" assets from a DRAFT render of this film:
#   assets/footage/rewind.mp4  the film 0-40 s played backwards at ~27x with VHS artefacts (1.5 s)
#   assets/thumbs/th00..th25   the editor timeline's footage thumbnails (one every 2 s of THIS film)
#   assets/thumbs/mon-end.jpg / mon-start.jpg  the editor preview monitor stills
#   assets/thumbs/wave.png     the music track's real waveform for the A1 lane
# Usage: bash scripts/make_rewind.sh renders/draft.mp4      (no argument = placeholders from the footage)
set -euo pipefail
cd "$(dirname "$0")/.."
D="${1:-}"; T=assets/thumbs; mkdir -p $T renders/tmp
ENC="-c:v libx264 -preset medium -crf 24 -pix_fmt yuv420p -r 30 -g 15 -keyint_min 15 -sc_threshold 0 -an -movflags +faststart"
SRC="$D"; [ -z "$D" ] && SRC=assets/footage/climax.mp4
LEN=40; [ -z "$D" ] && LEN=4
# keep every 13th frame of 0..LEN (~92 frames), play them backwards at 60 fps with a 2-frame smear -> 1.5 s at 30 fps, then VHS-ify
N=13; [ -z "$D" ] && N=2
ffmpeg -v error -y -t $LEN -i "$SRC" -vf "select='not(mod(n\,$N))',scale=960:540,setpts=N/60/TB,reverse,tmix=frames=2,fps=30,rgbashift=rh=-7:bh=7:gv=2,eq=saturation=1.35:contrast=1.12,noise=alls=22:allf=t,scale=1920:1080:flags=bilinear" -frames:v 45 $ENC assets/footage/rewind.mp4
for i in $(seq 0 25); do
  t=$((i*2+1)); [ -z "$D" ] && { f=$(ls assets/posters/[mt]*.jpg | sed -n "$(( (i % 20) + 1 ))p"); ffmpeg -v error -y -i "$f" -vf "scale=200:112:force_original_aspect_ratio=increase,crop=200:112" $T/th$(printf %02d $i).jpg; continue; }
  ffmpeg -v error -y -ss $t -i "$D" -frames:v 1 -vf "scale=200:112" -q:v 4 $T/th$(printf %02d $i).jpg
done
if [ -n "$D" ]; then
  ffmpeg -v error -y -ss 51.4 -i "$D" -frames:v 1 -vf "scale=960:540" -q:v 3 $T/mon-end.jpg
  ffmpeg -v error -y -ss 0.9 -i "$D" -frames:v 1 -vf "scale=960:540" -q:v 3 $T/mon-start.jpg
else
  cp assets/posters/m01-earth.jpg $T/mon-end.jpg; cp assets/posters/c00-roundhay.jpg $T/mon-start.jpg
fi
ffmpeg -v error -y -i assets/audio/era-remarkable.wav -filter_complex "aformat=channel_layouts=mono,showwavespic=s=1220x80:colors=0xFF8A5C:scale=sqrt" -frames:v 1 $T/wave.png
echo "twist assets ready (source: ${D:-placeholders})"
