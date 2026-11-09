#!/usr/bin/env bash
# dev helper: screenshot a local html file with the HyperFrames-managed headless Chrome. usage: shot.sh file.html out.png WxH
C=$(ls /root/.cache/hyperframes/chrome/chrome-headless-shell/*/chrome-headless-shell-linux64/chrome-headless-shell | tail -1)
timeout 90 "$C" --no-sandbox --disable-gpu --allow-file-access-from-files --hide-scrollbars --virtual-time-budget=4000 --window-size=${3/x/,} --screenshot="$2" "file://$1" 2>&1 | grep -v "^$" | tail -3
