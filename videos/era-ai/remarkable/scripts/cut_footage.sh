#!/usr/bin/env bash
# Trims, grades and transcodes every source into assets/footage/ (H.264, 30 fps, keyframe every 0.5 s, muted).
# Grades: MONT (consistent premium montage grade), RAW (deliberately flat "before"), CINE (ERA teal-orange "after"), COLD (the wall).
set -euo pipefail
cd "$(dirname "$0")/.."
M=_src/mixkit; A=_src/archive; E=_src/era; O=assets/footage
mkdir -p "$O" assets/posters renders/tmp
ENC="-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 30 -g 15 -keyint_min 15 -sc_threshold 0 -an -movflags +faststart"
COVER="scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080"
COVER720="scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720"
MONT="colorbalance=rs=-0.04:gs=-0.01:bs=0.05:rh=0.05:gh=0.01:bh=-0.04,eq=contrast=1.07:saturation=1.1:gamma=0.98"
RAW="eq=contrast=0.74:saturation=0.42:brightness=0.05:gamma=1.1,colorbalance=gm=0.03:bm=-0.02"
CINE="colorbalance=rs=-0.10:gs=-0.02:bs=0.13:rm=-0.02:bm=0.03:rh=0.13:gh=0.03:bh=-0.10,eq=contrast=1.2:saturation=1.22:gamma=0.94,vignette=PI/4.6"
COLD="colorbalance=rs=-0.06:bs=0.10:rm=-0.03:bm=0.05,eq=contrast=1.1:saturation=0.7:gamma=0.92"
cut() { # src start dur out vf
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$1" -vf "$5" $ENC "$O/$4.mp4"; }

# ---- Frame 1: cold open ----
cut $A/roundhay-1888.mp4 88.0 2.7 c00-roundhay "crop=652:480:102:0,format=gray,scale=1440:1080:flags=lanczos,eq=contrast=1.15:gamma=0.95,format=yuv420p,colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,noise=alls=10:allf=t"
cut $M/21617.mp4 1.5 1.0 m01-earth "$COVER,$MONT"
cut $A/apollo11-255-s-4655.mp4 261.6 1.0 m02-apollo "crop=1440:810:240:150,$COVER,$MONT"
cut $M/4269.mp4 2.0 1.0 m03-phones "$COVER,$MONT"
cut $M/34382.mp4 0.2 1.0 m04-skate "$COVER,$MONT"
cut $M/2686.mp4 3.3 1.0 m05-flames "$COVER,$MONT"
cut $M/33898.mp4 2.4 1.0 m06-dancer "$COVER,$MONT"
cut $M/2374.mp4 1.8 1.0 m07-clapper "$COVER,$MONT"
cut $M/1128.mp4 5.2 1.0 m08-surf "$COVER,$MONT"
cut $M/4401.mp4 6.0 1.0 m09-crossing "$COVER,$MONT"
cut $M/2273.mp4 12.2 1.0 m10-dunk "$COVER,$MONT"
cut $M/49645.mp4 1.0 1.0 m11-filming "$COVER,$MONT"
cut $M/4244.mp4 3.4 1.0 m12-fireworks "$COVER,$MONT"
cut $M/4185.mp4 0.5 0.6 q1-crowd "$COVER,$MONT"
cut $M/452.mp4 13.0 0.6 q2-breaker "$COVER,$MONT"
cut $M/2915.mp4 6.4 0.6 q3-kick "$COVER,$MONT"
cut $M/50551.mp4 3.5 0.6 q4-photographer "$COVER,$MONT"
# camera-roll mosaic: two frames from every source clip used in the film, labelled like unedited files (13 x 4 = 52 tiles)
i=0; rm -f renders/tmp/tile_*.jpg
for frac in 0.3 0.72; do for f in $M/*.mp4 $A/apollo11-255-s-4655.mp4; do i=$((i+1)); [ $i -gt 52 ] && break
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"); ss=$(python3 -c "print(f'{$d*$frac:.2f}')")
  [[ "$f" == *apollo* ]] && ss=$(python3 -c "print(262 + $i % 7)")
  ffmpeg -v error -y -ss "$ss" -i "$f" -frames:v 1 -vf "scale=320:180:force_original_aspect_ratio=increase,crop=320:180,eq=saturation=0.75,drawbox=y=150:w=320:h=30:color=black@0.55:t=fill,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf:text='IMG_$(printf %04d $((i*37+211))).MOV':x=8:y=157:fontsize=15:fontcolor=white@0.85" renders/tmp/tile_$(printf %03d $(( (i*29) % 101 + 1000 ))).jpg
done; done
ffmpeg -v error -y -pattern_type glob -i 'renders/tmp/tile_*.jpg' -vf "pad=328:188:4:4:color=0x0A0908,tile=13x4" -frames:v 1 -q:v 4 assets/posters/mosaic.jpg

# ---- Frame 2: the wall ----
cut $M/39841.mp4 6.7 1.7 w1-glow "$COVER,$COLD"
cut $M/1781.mp4 2.0 1.2 w2-laptop "$COVER,$COLD"
ffmpeg -v error -y -ss 0 -t 6.2 -i $M/28886.mp4 -vf "setpts=PTS/6,$COVER,$COLD" $ENC -t 1.0 $O/w3-clock.mp4
cut $M/25575.mp4 5.0 1.0 w4-headinhand "$COVER,$COLD"
cut $M/28901.mp4 1.0 1.0 w5-hourglass "$COVER,$COLD"

# ---- Frames 4-9: the transformations ----
cut $M/34382.mp4 2.0 1.0 t1-skate-raw "$COVER,$RAW"
# speed ramp: 0.00-0.35 s at 1x, then 0.35-1.12 s slowed to 0.36x with motion interpolation (the jump), graded
ffmpeg -v error -y -ss 0 -t 1.2 -i $M/34382.mp4 -filter_complex "[0:v]$COVER,fps=30,split[a][b];[a]trim=0:0.35,setpts=PTS-STARTPTS[x];[b]trim=0.35:1.12,setpts=(PTS-STARTPTS)/0.36,minterpolate=fps=30:mi_mode=blend[y];[x][y]concat=n=2:v=1[c];[c]$CINE[v]" -map "[v]" $ENC $O/t1-skate-edit.mp4
cut $M/39912.mp4 1.0 3.2 t2-travel-raw "$COVER,$RAW"
cut $M/39912.mp4 1.0 3.2 t2-travel-cine "$COVER,$CINE"
cut $M/2686.mp4 3.0 3.2 t3-cook-raw "$COVER,$RAW"
cut $M/2686.mp4 3.0 3.2 t3-cook "$COVER,$MONT,eq=saturation=1.15:contrast=1.06"
ffmpeg -v error -y -i $E/f03-looks.mp4 -vf "scale=1280:-2" $ENC $O/t4-looks.mp4
ffmpeg -v error -y -i $E/f07-tiktok.mp4 $ENC $O/t4-tiktok.mp4
cut $M/4026.mp4 3.0 1.6 t5-crowd-a "$COVER,$CINE"
cut $M/4344.mp4 9.5 1.4 t5-crowd-b "$COVER,$CINE"
cut $A/apollo11-255-s-4655.mp4 266.0 2.8 t6-rocket "crop=1440:810:240:110,$COVER,$MONT,eq=contrast=1.08"
# light-leak overlay (screen-blended in HTML): synthesised, no stock
python3 scripts/make_leak.py | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 640x360 -r 30 -i - -vf "scale=1280:720:flags=bicubic,gblur=sigma=12" $ENC $O/fx-leak.mp4

# ---- Frame 11: climax supercut (4.0 s, frame-exact boundaries on a 30 fps grid) ----
rm -f renders/tmp/sc_*.mp4; : > renders/tmp/sc.txt
SEG=( # src start
 "$M/4185.mp4 2.5" "$M/1127.mp4 12.0" "$M/2273.mp4 12.5" "$M/51297.mp4 9.0" "$M/4118.mp4 17.0" "$M/4231.mp4 3.0" "$M/4344.mp4 1.0" "$M/39912.mp4 6.0"
 "$M/452.mp4 20.0" "$A/apollo11-255-s-4655.mp4 268.0" "$M/2788.mp4 3.0" "$M/50267.mp4 8.0" "$M/4188.mp4 9.0" "$M/40102.mp4 9.0" "$M/1704.mp4 4.0" "$M/2915.mp4 7.0"
 "$M/2686.mp4 6.6" "$M/49645.mp4 3.0" "$M/4269.mp4 3.0" "$M/34382.mp4 0.6" "$M/4155.mp4 22.0" )
BOUND=(0 0.25 0.5 0.75 1.0 1.25 1.5 1.75 2.0 2.125 2.25 2.375 2.5 2.625 2.75 2.875 3.0 3.125 3.25 3.375 3.5 4.0)
for k in $(seq 0 20); do
  set -- ${SEG[$k]}; s=$1; st=$2
  f0=$(python3 -c "print(round(${BOUND[$k]}*30))"); f1=$(python3 -c "print(round(${BOUND[$((k+1))]}*30))"); n=$((f1-f0))
  pre=""; [[ "$s" == *apollo* ]] && pre="crop=1440:810:240:150,"
  ffmpeg -v error -y -ss "$st" -i "$s" -vf "${pre}fps=30,$COVER,$CINE" -frames:v $n $ENC renders/tmp/sc_$(printf %02d $k).mp4
  echo "file 'sc_$(printf %02d $k).mp4'" >> renders/tmp/sc.txt
done
ffmpeg -v error -y -f concat -safe 0 -i renders/tmp/sc.txt $ENC $O/climax.mp4

# posters (first frame) for every footage file
for f in $O/*.mp4; do b=$(basename "$f" .mp4); ffmpeg -v error -y -i "$f" -frames:v 1 -vf "scale=960:-2" -q:v 5 assets/posters/$b.jpg; done
ls -la $O | tail -n +2 | awk '{s+=$5} END {print "footage bytes:", s}'
