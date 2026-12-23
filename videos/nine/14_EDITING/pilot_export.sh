#!/bin/bash
# joins one version and checks it.  pilot_export.sh VOICE OUT.mp4 [folder with the shots] [sound.wav]
set -e; cd "$(dirname "$0")"; V=$1; O=$2; D=${3:-/home/user/nine/pp/$V}; W=${4:-/home/user/nine/stems/pilot_$V.wav}; T=$(mktemp -d); L=$T/l.txt
VOICE=$V python3 pilot.py list | grep ^s | while read n a d; do want=$(python3 -c "print(round($d*30))"); got=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 $D/$n.mp4); [ "$want" = "$got" ] || echo "FRAMES $n want $want got $got" >&2; echo "file '$D/$n.mp4'"; done > $L
ffmpeg -v error -y -f concat -safe 0 -i $L -i $W -map 0:v -map 1:a -c:v libx264 -preset medium -tune animation -b:v 14M -maxrate 20M -bufsize 28M -profile:v high -pix_fmt yuv420p -r 30 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -aac_pns 0 -aac_tns 0 -af alimiter=limit=0.82 -ar 48000 -shortest -movflags +faststart $O
echo "$O $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 $O) film $(VOICE=$V python3 pilot.py dur)"; ffmpeg -v error -i $O -f null - && echo decodes clean
