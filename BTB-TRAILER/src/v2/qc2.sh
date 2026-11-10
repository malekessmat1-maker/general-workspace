#!/usr/bin/env bash
# QC for an export: stream facts, 2 fps contact sheets (whole film), 6 fps sheets of the cold open / title sting / end card,
# black + freeze scan, loudness + true peak. Sheets go to /dev/shm/btb/qc/<fmt>/ and production/v2/progress/.
set -euo pipefail; cd "$(dirname "$0")/../.."
F=${1:-16x9}; V=exports/BTB-TRAILER-$F-v2.mp4; O=/dev/shm/btb/qc2/$F; mkdir -p $O
C() { python3 -c "import json;print(json.load(open('production/v2/cues.json'))['$1'])"; }
if [ "$F" = 16x9 ]; then S=384:216; T2=10x8; T6=8x5; else S=216:384; T2=16x5; T6=12x3; fi
DT="drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.6"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of compact $V
ffmpeg -v error -y -i $V -vf "fps=2,scale=$S,$DT,tile=$T2" -frames:v 2 $O/sheet-2fps-%d.jpg
ffmpeg -v error -y -ss 0 -t 7.0 -i $V -vf "fps=6,scale=$S,$DT,tile=$T6" -frames:v 1 $O/sheet-6fps-coldopen.jpg
A=$(python3 -c "print($(C title)-1.2)"); ffmpeg -v error -y -ss $A -t 6.0 -i $V -vf "fps=6,scale=$S,$DT,tile=$T6" -frames:v 1 $O/sheet-6fps-sting.jpg
A=$(python3 -c "print($(C end)-0.6)"); ffmpeg -v error -y -ss $A -t 6.0 -i $V -vf "fps=6,scale=$S,$DT,tile=$T6" -frames:v 1 $O/sheet-6fps-endcard.jpg
echo "--- black frames (blackdetect d>=0.03 pic_th=0.98):"; ffmpeg -v info -i $V -vf blackdetect=d=0.03:pic_th=0.98 -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "--- frozen stretches (freezedetect n=-60dB d>=0.5):"; ffmpeg -v info -i $V -vf freezedetect=n=-60dB:d=0.5 -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" | paste - - - || echo none
echo "--- loudness:"; (ffmpeg -nostats -v info -i $V -af ebur128=peak=true -f null - 2>&1 | tail -14 | grep -E "I:|LRA:|Peak:") || true
cp $O/sheet-2fps-1.jpg production/v2/progress/$F-sheet-2fps-a.jpg; cp $O/sheet-2fps-2.jpg production/v2/progress/$F-sheet-2fps-b.jpg 2>/dev/null || true
for k in coldopen sting endcard; do cp $O/sheet-6fps-$k.jpg production/v2/progress/$F-6fps-$k.jpg; done
