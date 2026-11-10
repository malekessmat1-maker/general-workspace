#!/usr/bin/env bash
# QC for an export: contact sheets (2 fps whole film; 6 fps around sketch->colour and around the logo), black/blank scan, loudness.
set -euo pipefail; cd "$(dirname "$0")/.."
F=${1:-16x9}; V=exports/POWER-MAKING-OF-$F-v3.mp4; O=/dev/shm/pm/qc/$F; mkdir -p $O
C() { python3 -c "import json;print(json.load(open('production/cues.json'))['$1'])"; }
if [ "$F" = 16x9 ]; then S=384:216; T2=10x8; T6=8x6; else S=216:384; T2=16x5; T6=12x4; fi
DT="drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black@0.6"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of compact $V
ffmpeg -v error -y -i $V -vf "fps=2,scale=$S,$DT,tile=$T2" -frames:v 1 $O/sheet-2fps.jpg
A=$(python3 -c "print($(C brush)-0.5)"); ffmpeg -v error -y -ss $A -t 8.0 -i $V -vf "fps=6,scale=$S,$DT,tile=$T6" -frames:v 1 $O/sheet-6fps-colour.jpg
A=$(python3 -c "print($(C logo)-0.4)"); ffmpeg -v error -y -ss $A -t 8.0 -i $V -vf "fps=6,scale=$S,$DT,tile=$T6" -frames:v 1 $O/sheet-6fps-logo.jpg
echo "--- black frames (blackdetect d>=0.03 pic_th=0.98):"; ffmpeg -v info -i $V -vf blackdetect=d=0.03:pic_th=0.98 -an -f null - 2>&1 | grep -o "black_start.*" || echo none
echo "--- frozen/blank stretches (freezedetect n=-60dB d>=0.7):"; ffmpeg -v info -i $V -vf freezedetect=n=-60dB:d=0.7 -an -f null - 2>&1 | grep -o "freeze_[a-z]*: [0-9.]*" | paste - - - || echo none
echo "--- loudness:"; ffmpeg -v info -i $V -af ebur128=peak=true -f null - 2>&1 | grep -A12 "Summary" | grep -E "I:|LRA:|Peak:"
A=$(python3 -c "print($(C lift)-0.2)"); ffmpeg -v error -y -ss $A -t 4.0 -i $V -vf "fps=6,scale=$S,$DT,tile=${T6%x*}x3" -frames:v 1 $O/sheet-6fps-popup.jpg
A=$(python3 -c "print($(C twist)-0.3)"); ffmpeg -v error -y -ss $A -t 4.0 -i $V -vf "fps=6,scale=$S,$DT,tile=${T6%x*}x3" -frames:v 1 $O/sheet-6fps-twist.jpg
# v3: every stage at 6 fps, and the address frames at full size for the spelling check
ffmpeg -v error -y -ss 0 -t 4.0 -i $V -vf "fps=6,scale=$S,$DT,tile=${T6%x*}x3" -frames:v 1 $O/sheet-6fps-script.jpg
A=$(python3 -c "print($(C swap)-0.3)"); ffmpeg -v error -y -ss $A -t 4.0 -i $V -vf "fps=6,scale=$S,$DT,tile=${T6%x*}x3" -frames:v 1 $O/sheet-6fps-board.jpg
A=$(python3 -c "print($(C shot)-0.4)"); ffmpeg -v error -y -ss $A -t 5.4 -i $V -vf "fps=4,scale=$S,$DT,tile=${T6%x*}x3" -frames:v 1 $O/sheet-4fps-feel.jpg
A=$(python3 -c "print($(C twist)-0.4)"); ffmpeg -v error -y -ss $A -i $V -frames:v 1 $O/address-full.png
A=$(python3 -c "print($(C D)-0.15)"); ffmpeg -v error -y -ss $A -i $V -frames:v 1 $O/last-full.png
