#!/usr/bin/env bash
# QC for an export: 2 fps sheet of the whole film; 6 fps sheets of beats 2, 5, 6, 7, 8 and the end; full-size address frames;
# black / frozen scan; loudness.   usage: bash src/qc.sh 16x9|9x16   -> /dev/shm/ps/qc/<fmt>/
set -euo pipefail; cd "$(dirname "$0")/.."
F=${1:-16x9}; V=exports/POWER-STANDARD-$F.mp4; O=/dev/shm/ps/qc/$F; rm -rf $O; mkdir -p $O
C() { python3 -c "import json;c=json.load(open('production/cues.json'));print($1)"; }
if [ "$F" = 16x9 ]; then S=480:270; T2=8x10; T6=6x4; else S=270:480; T2=13x6; T6=8x3; fi
DT="drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.6"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of compact $V
ffmpeg -v error -y -i $V -vf "fps=2,scale=$S,$DT,tile=$T2" -frames:v 1 -update 1 $O/sheet-2fps.jpg
six() { ffmpeg -v error -y -ss $2 -t 4.0 -i $V -vf "fps=6,scale=$S,$DT,tile=$T6" -frames:v 1 -update 1 $O/sheet-6fps-$1.jpg; }
six beat2 $(C "c['strike'][0]-0.3"); six beat2b $(C "c['strike'][3]-0.3"); six beat5 $(C "c['dark']"); six beat6 $(C "c['i6']"); six beat7 $(C "c['i7']"); six beat8 $(C "c['bone']"); six end $(C "c['logo']-0.5")
ffmpeg -v error -y -ss $(C "c['D']-1.0") -i $V -frames:v 1 -update 1 $O/address-full.png
ffmpeg -v error -y -ss $(C "c['D']-0.07") -i $V -frames:v 1 -update 1 $O/last-full.png
ffmpeg -v error -y -ss 0 -i $V -frames:v 1 -update 1 $O/first-full.png
echo "--- black frames (blackdetect d>=0.03 pic_th=0.98):"; ffmpeg -v info -i $V -vf blackdetect=d=0.03:pic_th=0.98 -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "--- frozen stretches (freezedetect n=-90dB d>=0.2: the header timecode changes every frame until beat 9, so only the beat 9-11 holds may appear):"; ffmpeg -v info -i $V -vf freezedetect=n=-90dB:d=0.2 -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" | paste - - - || echo none
echo "--- loudness:"; ffmpeg -v info -i $V -af ebur128=peak=true -f null - 2>&1 | grep -A14 "Summary" | grep -E "I:|LRA:|Peak:"
