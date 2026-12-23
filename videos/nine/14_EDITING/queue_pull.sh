#!/bin/bash
# every moving frame of the reveal, tall version, then all three "Hidden" exports
cd "$(dirname "$0")/scenes"; B=/home/user/supakoto/r3/bv/bin/python
while pgrep -f "wide.py lc extra pull" >/dev/null; do sleep 5; done
THR=4 nice -n 5 $B lc3d.py extra pullx:9-45,77-92 2>&1 | grep -E "^FR|Error" | tail -n 1
ls /home/user/nine/raw/covered/pullx_*.jpg /home/user/nine/raw/covered_h/pull_*.jpg | wc -l
cd ..; ./build.sh covered h; ./build.sh covered v; ./build.sh covered v clean; echo PULL DONE
