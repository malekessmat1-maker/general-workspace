#!/usr/bin/env bash
# 15 s teaser cut from the finished 16:9 film (the 4K master if present, else the preview): lamp, archive, the impact cut, the gym,
# the award, then the decision -> red point -> folder -> end card + sonic logo. Audio: M&E under the picture beats, the full mix for the finale.
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC=exports/preview/POWER-LAUNCH-PREVIEW.mp4   # 1080p source (the 4K source needs too much RAM for the multi-trim graph)
ME=assets/music/stems/music-and-effects.flac; MIX=assets/music/power-film-mix.flac
SEG=("1.0 2.4" "8.2 1.6" "52.3 2.0" "72.8 1.5" "88.5 1.2" "139.4 4.2" "161.0 2.1")
F=""; A=""; n=0
for s in "${SEG[@]}"; do set -- $s
  F+="[0:v]trim=start=$1:duration=$2,setpts=PTS-STARTPTS,scale=1920:1080:flags=lanczos,fps=24[v$n];"
  src=1; [ $n -ge 5 ] && src=2
  A+="[$src:a]atrim=start=$1:duration=$2,asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=$(python3 -c "print($2-0.04)"):d=0.04[a$n];"
  n=$((n+1)); done
CAT=""; for i in $(seq 0 $((n-1))); do CAT+="[v$i][a$i]"; done
ffmpeg -v error -y -i "$SRC" -i "$ME" -i "$MIX" -filter_complex "${F}${A}${CAT}concat=n=$n:v=1:a=1[v][a];[a]loudnorm=I=-14:TP=-1.5:LRA=11[an]" \
  -map "[v]" -map "[an]" -c:v libx264 -preset slow -crf 19 -maxrate 8M -bufsize 16M -pix_fmt yuv420p -r 24 -c:a aac -b:a 320k -ar 48000 -movflags +faststart exports/teasers/POWER-TEASER-15S-16x9.mp4
python3 - <<'PY'
# SRT for the teaser: the only VO inside the cut is a7_3 "And start building." (139.4 in source -> 8.7 s in the teaser)
open("exports/teasers/POWER-TEASER-15S-16x9.srt", "w").write("1\n00:00:08,700 --> 00:00:10,470\nAnd start building.\n\n")
PY
echo "wrote exports/teasers/POWER-TEASER-15S-16x9.mp4"
