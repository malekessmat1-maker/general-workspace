#!/bin/bash
# joins one version's caption-free shots, adds the sound, then writes the captioned film and, if asked, the clean one.
# pilot_export.sh VOICE OUTDIR [clean]
set -e; cd "$(dirname "$0")"; export VOICE=$1; O=$2; D=${PP:-/home/user/nine/pp}/$1; W=${ST:-/home/user/nine/stems}/pilot_$1.wav; T=$(mktemp -d); bad=0
X="-c:v libx264 -preset medium -tune animation -b:v 14M -maxrate 20M -bufsize 28M -profile:v high -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart"
while read n a d; do want=$(python3 -c "print(round($d*30))"); got=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 $D/$n.mp4 || echo none); [ "$want" = "$got" ] || { echo "FRAMES $n want $want got $got"; bad=1; }; echo "file '$D/$n.mp4'" >> $T/l.txt; done < <(python3 pilot.py list | grep ^s)
[ $bad = 0 ] || exit 1
ffmpeg -v error -y -f concat -safe 0 -i $T/l.txt -i $W -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -aac_pns 0 -aac_tns 0 -af alimiter=limit=0.82:level=false -ar 48000 -shortest $T/j.mp4
python3 pilot.py burn $T/j.mp4 $O/sami_e01_$1.mp4 $X
[ "$3" = clean ] && ffmpeg -v error -y -i $T/j.mp4 -c:a copy $X $O/sami_e01_$1_clean.mp4
for f in $O/sami_e01_$1*.mp4; do echo "$f $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 $f) film $(python3 pilot.py dur) errors $(ffmpeg -v error -i $f -f null - 2>&1 | wc -l)"; done; rm -r "$T"
