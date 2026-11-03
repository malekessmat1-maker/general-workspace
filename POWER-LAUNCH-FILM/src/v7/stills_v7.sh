#!/usr/bin/env bash
# v7: small JPEG stills (480 px wide) pulled from licence-clean stock + POWER portfolio clips, for the collage / calendar / grid scenes.
set -euo pipefail; cd "$(dirname "$0")/../.."
O=assets/v7/stills; mkdir -p "$O"
s() { ffmpeg -v error -y -ss "$2" -i "$1" -frames:v 1 -vf "scale=480:-2" -q:v 5 "$O/$3.jpg"; }
F=assets/footage
s $F/v3/mk-34469-street-vlog.mp4 2.0 st01; s $F/v52/mk-8784.mp4 3.0 st02; s $F/v3/mk-46352-outdoor-vlog.mp4 3.0 st03; s $F/v3/mk-34477-studio-setup.mp4 3.0 st04
s $F/v3/mk-41290-vlogger-vertical.mp4 3.0 st05; s $F/v3/mk-42323-influencer-vertical.mp4 3.0 st06; s $F/v52/mk-51614.mp4 2.0 st07; s $F/v52/mk-41273.mp4 4.0 st08
s $F/v3/mk-44048-podcast-talk.mp4 4.0 st09; s $F/v3/mk-44028-podcast-2.mp4 3.0 st10; s $F/v52/mk-21364.mp4 5.0 st11; s $F/v52/mk-13168.mp4 6.0 st12
s $F/v52/mk-4911.mp4 5.0 st13; s $F/v52/mk-32590.mp4 8.0 st14; s $F/v52/mk-22427.mp4 4.0 st15; s $F/v52/mk-14084.mp4 4.0 st16
s $F/v3/mk-44049-broll-mic.mp4 3.0 st17; s $F/mixkit/mixkit-1781-typing-laptop.mp4 3.0 st18; s $F/v52/mk-24063.mp4 6.0 st19; s $F/v3/mk-46352-outdoor-vlog.mp4 6.5 st20
s $F/v3/mk-34469-street-vlog.mp4 5.5 st21; s $F/v52/mk-8784.mp4 9.0 st22; s $F/v3/mk-41290-vlogger-vertical.mp4 6.5 st23; s $F/v3/mk-42323-influencer-vertical.mp4 6.5 st24
s $F/v31/luke-edit.mp4 3.0 pf01; s $F/v31/robert-edit.mp4 4.0 pf02; s $F/v31/iman-luxury.mp4 3.0 pf03; s $F/v31/podcast-neon.mp4 3.0 pf04
s $F/v31/level-complex.mp4 4.0 pf05; s $F/v31/eric-edmonds.mp4 3.0 pf06; s $F/v31/luke-podcast.mp4 4.0 pf07; s $F/v31/robert-doc.mp4 3.0 pf08
s $F/v31/iman-edit.mp4 4.0 pf09; s $F/v31/level-medium.mp4 4.0 pf10; s $F/v31/luke-type3.mp4 3.0 pf11; s $F/v31/mg-youtube-3d.mp4 3.0 pf12
du -sh "$O"; ls "$O" | wc -l
