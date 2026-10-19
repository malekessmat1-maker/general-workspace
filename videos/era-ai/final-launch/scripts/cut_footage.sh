#!/usr/bin/env bash
# Trims, grades and transcodes every source into assets/footage/ at 24 fps (H.264, keyframe every 0.5 s, muted).
# Each era of the history montage gets its own baked look; the ERA section reuses the "remarkable" grades.
#   SEPIA  1888 nitrate: mono, sepia tone, heavy grain, per-frame exposure flicker (4:3, 1440x1080)
#   BW16   1948-61 16 mm: mono, silver contrast, grain, light flicker (4:3)
#   KODA   1970 colour 16 mm: faded warm Ektachrome look (4:3)
#   VHS    1980s tape: chroma bleed, soft luma, lifted blacks, saturation pop, colour noise (4:3)
#   COLD   now: cool, desaturated night-office look (16:9)
#   RAW / CINE / MONT  ERA before / after / montage grades (16:9)
set -euo pipefail
cd "$(dirname "$0")/.."
M=_src/mixkit; A=_src/archive; E=_src/era; O=assets/footage; P=assets/img
mkdir -p "$O" "$P" renders/tmp
ENC="-c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -r 24 -g 12 -keyint_min 12 -sc_threshold 0 -an -movflags +faststart"
COVER="scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080"
C43="scale=1440:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1440:1080"
SEPIA="format=gray,eq=contrast=1.18:gamma=0.92,format=yuv420p,colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,eq=brightness='0.035*sin(n*2.7)+0.02*sin(n*7.1)':eval=frame,noise=alls=14:allf=t"
BW16="format=gray,eq=contrast=1.12:gamma=0.97,format=yuv420p,colorbalance=rh=0.02:bh=-0.02:rs=-0.01:bs=0.02,eq=brightness='0.018*sin(n*3.3)':eval=frame,noise=alls=9:allf=t"
KODA="colorbalance=rs=0.05:gs=-0.02:bs=-0.06:rm=0.04:bm=-0.05:rh=0.06:gh=0.02:bh=-0.05,eq=contrast=1.06:saturation=0.82:gamma=1.02,noise=alls=8:allf=t"
VHS="scale=480:360,scale=1440:1080:flags=bicubic,rgbashift=rh=-5:bh=5:rv=1,eq=contrast=1.12:saturation=1.3:brightness=0.015,colorbalance=bs=0.04:bm=0.03,noise=c0s=6:c1s=14:c2s=14:allf=t"
COLD="colorbalance=rs=-0.06:bs=0.10:rm=-0.03:bm=0.05,eq=contrast=1.1:saturation=0.72:gamma=0.92"
MONT="colorbalance=rs=-0.04:gs=-0.01:bs=0.05:rh=0.05:gh=0.01:bh=-0.04,eq=contrast=1.07:saturation=1.1:gamma=0.98"
RAW="eq=contrast=0.74:saturation=0.42:brightness=0.05:gamma=1.1,colorbalance=gm=0.03:bm=-0.02"
CINE="colorbalance=rs=-0.10:gs=-0.02:bs=0.13:rm=-0.02:bm=0.03:rh=0.13:gh=0.03:bh=-0.10,eq=contrast=1.18:saturation=1.2:gamma=0.95,vignette=PI/4.6"
EMBER="colorbalance=rs=0.06:gs=-0.01:bs=-0.10:rm=0.10:gm=0.0:bm=-0.08:rh=0.10:gh=0.02:bh=-0.08,eq=contrast=1.16:saturation=1.25:gamma=0.96,vignette=PI/4.8"
cut() { ffmpeg -v error -y -ss "$2" -t "$3" -i "$1" -vf "$5" $ENC "$O/$4.mp4"; }

# ---- history: 1888 ----
cut $A/roundhay-1888.mp4 88.0 3.2 h0-roundhay "crop=652:480:102:0,scale=1440:1080:flags=lanczos,$SEPIA"
# ---- history: we learned to cut (1948-1970 16 mm) ----
cut $A/facts-about-film-1948.mp4 65.0 1.2 h1-strip "$C43,$BW16"
cut $A/making-films-1954.mp4 866.0 1.2 h1-moviola "$C43,$BW16"
cut $A/making-films-1954.mp4 881.1 1.0 h1-sync "$C43,$BW16"
cut $A/facts-about-film-1948.mp4 115.5 1.0 h1-reel "$C43,$BW16"
cut $A/afvn-1970.mp4 139.6 1.6 h1-splice "$C43,$KODA"
cut $A/projector-1961.mp4 60.0 1.4 h1-spin "$C43,$BW16"
# ---- history: we learned to cut faster (tape) ----
cut $M/52198.mp4 0.6 1.4 h2-reels "$C43,$VHS"
cut $A/afvn-1970.mp4 632.5 1.2 h2-camera "$C43,$VHS"
cut $A/afvn-1970.mp4 537.0 1.2 h2-monitor "$C43,$VHS"
cut $A/afvn-1970.mp4 441.0 1.2 h2-studio "$C43,$VHS"
# ---- history: then we got this / forever (now) ----
cut $M/41643.mp4 0.6 1.4 h3-coder "$COVER,$COLD"
cut $M/41266.mp4 3.0 1.2 h3-keys "$COVER,$COLD"
cut $M/39852.mp4 3.2 1.6 h4-tired "$COVER,$COLD"
ffmpeg -v error -y -ss 0 -t 7.2 -i $M/28886.mp4 -vf "setpts=PTS/6,$COVER,$COLD" $ENC -t 1.2 $O/h4-clock.mp4
cut $M/25575.mp4 5.0 1.2 h4-woman "$COVER,$COLD"
cut $M/39841.mp4 6.7 1.3 h4-overtime "$COVER,$COLD"
cut $M/28901.mp4 1.0 1.2 h4-hourglass "$COVER,$COLD"

# ---- ERA beats (real ERA output = the user's own footage; untouched apart from scale/speed) ----
ffmpeg -v error -y -i $E/f00-raw-slow.mp4 -vf "$COVER" $ENC $O/e1-raw.mp4
ffmpeg -v error -y -i $E/f03-looks.mp4 -vf "setpts=PTS/1.6,$COVER" $ENC $O/e1-looks.mp4
ffmpeg -v error -y -i $E/f09-neon.mp4 -vf "$COVER" $ENC $O/e1-neon.mp4
ffmpeg -v error -y -i $E/f10-mono.mp4 -vf "$COVER" $ENC $O/e1-mono.mp4
ffmpeg -v error -y -ss 2.5 -i $E/f04-askedit.mp4 -vf "$COVER" $ENC $O/e6-ask.mp4
ffmpeg -v error -y -i $E/f07-tiktok.mp4 -vf "scale=1080:1920:flags=lanczos" $ENC $O/e4-tiktok.mp4
ffmpeg -v error -y -i $E/f07-youtube.mp4 -vf "$COVER" $ENC $O/e4-youtube.mp4
ffmpeg -v error -y -i $E/f01-graded.mp4 -vf "$COVER" $ENC $O/e5-graded.mp4
ffmpeg -v error -y -i $E/f02-rawwipe.mp4 -vf "$COVER" $ENC $O/e5-rawwipe.mp4
# stock transformations
cut $M/39912.mp4 1.0 3.6 e2-moto-raw "$COVER,$RAW"
cut $M/39912.mp4 1.0 3.6 e2-moto-cine "$COVER,$CINE"
cut $M/2686.mp4 3.0 3.6 e4-cook "$COVER,$MONT,eq=saturation=1.15:contrast=1.06"
cut $M/4344.mp4 8.6 3.6 e5-club-raw "$COVER,$RAW"
cut $M/4344.mp4 8.6 3.6 e5-club-ember "$COVER,$EMBER"
cut $M/4026.mp4 2.4 3.6 e5-dj-ember "$COVER,$EMBER"
# skate: speed-ramped edit + subject matte reused verbatim from ../remarkable (same timing)
for f in t1-skate-raw.mp4 t1-skate-edit.mp4 t1-skate-matte.webm; do ln -f ../remarkable/assets/footage/$f $O/e3-${f#t1-}; done

# ---- climax supercut (2.5 s, accelerating, frame-exact on the 24 fps grid) ----
rm -f renders/tmp/sc_*.mp4; : > renders/tmp/sc.txt
SEG=( "$M/4185.mp4 2.5:MONT" "$M/1127.mp4 12.0:CINE" "$M/2273.mp4 12.5:CINE" "$M/51297.mp4 9.0:EMBER" "$M/4118.mp4 17.0:CINE" "$M/4231.mp4 3.0:CINE"
 "$M/39912.mp4 6.0:CINE" "$M/452.mp4 20.0:EMBER" "$M/2788.mp4 3.0:CINE" "$M/50267.mp4 8.0:EMBER" "$M/4188.mp4 9.0:CINE" "$M/40102.mp4 9.0:CINE"
 "$M/1704.mp4 4.0:CINE" "$M/2915.mp4 7.0:CINE" "$M/2686.mp4 6.6:MONT" "$M/49645.mp4 3.0:CINE" "$M/4269.mp4 3.0:EMBER" "$M/34382.mp4 0.6:CINE" "$M/4155.mp4 22.0:EMBER" )
FR=(6 6 5 5 4 4 3 3 3 2 2 2 2 2 2 2 2 2 5)   # frames per shot -> 60 frames = 2.5 s
for k in $(seq 0 18); do
  spec=${SEG[$k]}; s=${spec%% *}; rest=${spec#* }; st=${rest%%:*}; g=${rest#*:}
  ffmpeg -v error -y -ss "$st" -i "$s" -vf "fps=24,$COVER,${!g}" -frames:v ${FR[$k]} $ENC renders/tmp/sc_$(printf %02d $k).mp4
  echo "file 'sc_$(printf %02d $k).mp4'" >> renders/tmp/sc.txt
done
ffmpeg -v error -y -f concat -safe 0 -i renders/tmp/sc.txt $ENC $O/c-climax.mp4

# ---- 3D wall: short graded loops at 640x360 (light to decode) ----
W="scale=640:360:force_original_aspect_ratio=increase,crop=640:360"
cut $M/1128.mp4 5.2 3.6 w-surf "$W,$CINE"
cut $M/33898.mp4 2.4 3.6 w-dancer "$W,$EMBER"
cut $M/4244.mp4 3.4 3.6 w-fireworks "$W,$MONT"
cut $M/4401.mp4 6.0 3.6 w-crossing "$W,$CINE"
cut $M/2273.mp4 11.0 3.6 w-dunk "$W,$CINE"
cut $M/49645.mp4 1.0 3.6 w-couple "$W,$MONT"
# posters (stills) for the wall
still() { ffmpeg -v error -y -ss "$2" -i "$1" -frames:v 1 -vf "$W,$4" -q:v 3 "$P/$3.jpg"; }
still $M/4231.mp4 3.0 p-tokyo "$CINE"; still $M/2788.mp4 3.0 p-cabins "$CINE"; still $M/50267.mp4 8.0 p-road "$EMBER"
still $M/4188.mp4 9.0 p-stage "$CINE"; still $M/40102.mp4 9.0 p-plane "$CINE"; still $M/4118.mp4 17.0 p-chef "$CINE"
still $M/452.mp4 20.0 p-breaker "$EMBER"; still $M/1704.mp4 4.0 p-stars "$CINE"
echo "footage done"; du -sh $O $P
