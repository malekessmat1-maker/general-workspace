#!/usr/bin/env bash
# v7.2: client-supplied MrBeast / Alex Hormozi clips (private reference film only; NOT licensed - LICENSE-REGISTER C72*).
# Vertical sources -> 16:9 crops of the face/scene that exclude their burned-in captions, URL, titles and lower-thirds. 24 fps.
set -euo pipefail; cd "$(dirname "$0")/../.."
U=/root/.claude/uploads/5e7731e3-d485-5797-b40c-bfc17419e5ef
MB=$U/1abad112-Mrbeast_talks_about_how_to_get_HIGHER_RETENTION_RATE_-_Podcast_Clips_1080p.mp4
MH=$U/9a1d9de6-MrBeast_explains_the_Importance_of_the_Hook_-_Outstanding_Advice_720p.mp4
HZ=$U/8889ee04-My_Best_Advice_for_Creating_Content_-_Alex_Hormozi_1080p.mp4
HM=$U/8a5e1ce1-vidssave.com_Master_of_Youtube_720P.mp4
O=assets/v7/client
x() { ffmpeg -v error -y -ss "$2" -t "$3" -i "$1" -an -vf "fps=24,crop=$5,scale=1280:720:flags=lanczos" -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p "$O/$4.mp4"; }
x "$MB" 4.4 5 mb1 1080:608:0:250;  x "$MB" 12.0 5 mb2 1080:608:0:250;  x "$MB" 18.0 5 mb3 1080:608:0:250
x "$MH" 1.2 5.6 mbh 720:405:0:250
x "$HZ" 0.5 7 hz1 1080:608:0:430;  x "$HZ" 7.5 7 hz2 1080:608:0:430
x "$HM" 27.0 8 hm1 720:396:0:326;  x "$HM" 39.0 4 hm2 720:396:0:326
du -sh "$O"
