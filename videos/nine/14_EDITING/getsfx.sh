#!/bin/bash
# getsfx.sh ID...: fetch free Mixkit effects that are not here yet
for i in "$@"; do [ -s /home/user/supakoto/sfx/$i.mp3 ] || curl -s -m 30 -A Mozilla/5.0 -o /home/user/supakoto/sfx/$i.mp3 https://assets.mixkit.co/active_storage/sfx/$i/$i-preview.mp3 & done; wait
