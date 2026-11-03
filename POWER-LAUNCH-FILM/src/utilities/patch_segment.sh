#!/usr/bin/env bash
# Re-render one time span of a finished deliverable and splice it in losslessly (stream copy at keyframes).
# Usage: patch_segment.sh <format: hero|hero4k|vertical> <final.mp4> <start_s> <end_s|end> <finish-mode: web|master|vertical>
# start/end must fall on keyframes of the final file (finish.sh uses -g 48 = a keyframe every 2 s; check with ffprobe).
set -euo pipefail
cd "$(dirname "$0")/../.."
FMT="$1"; FIN="$2"; A="$3"; B="$4"; MODE="$5"; T=/dev/shm/patch-$FMT; rm -rf "$T"; mkdir -p "$T"
export TMPDIR=/dev/shm/tmp HYPERFRAMES_EXTRACT_CACHE_DIR=/dev/shm/hfx HYPERFRAMES_HISTORY_ROOT=/dev/shm/hfh
python3 src/utilities/build.py "$FMT" >/dev/null
EARGS=(); [ "$B" != end ] && EARGS=(--end "$B")
npx --yes hyperframes@0.8.230 render --fps 24 --workers 2 --no-browser-gpu --crf 14 --start "$A" "${EARGS[@]}" -o "$T/raw.mp4" > "renders/logs/patch-$FMT-$A.log" 2>&1
src/utilities/finish.sh "$T/raw.mp4" "$T/fin.mp4" assets/music/power-film-mix.flac "$MODE" "$A" >/dev/null
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$FIN")
ffmpeg -v error -y -i "$FIN" -t "$A" -map 0:v -c copy "$T/p1.mp4"
if [ "$B" != end ]; then NF=$(python3 -c "print(round(($B-$A)*24))"); else NF=$(python3 -c "print(round((165.0-$A)*24))"); fi
ffmpeg -v error -y -i "$T/fin.mp4" -map 0:v -frames:v "$NF" -c copy "$T/p2.mp4"   # the ranged render returns ~2 extra frames: keep exactly NF
if [ "$B" != end ]; then ffmpeg -v error -y -ss "$B" -i "$FIN" -map 0:v -c copy "$T/p3.mp4"; printf "file '%s'\n" "$T/p1.mp4" "$T/p2.mp4" "$T/p3.mp4" > "$T/l.txt"
else printf "file '%s'\n" "$T/p1.mp4" "$T/p2.mp4" > "$T/l.txt"; fi
ffmpeg -v error -y -f concat -safe 0 -i "$T/l.txt" -i "$FIN" -map 0:v -map 1:a -c copy -movflags +faststart "$T/out.mp4"
echo "orig $DUR -> new $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$T/out.mp4") frames $(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$T/out.mp4")"
mv "$T/out.mp4" "$FIN"; rm -rf "$T"; echo "patched $FIN [$A, $B]"
