#!/bin/bash
# after the exports: large stills of the pilot's stage, then the two shots that need no character
cd "$(dirname "$0")/scenes"; B=/home/user/supakoto/r3/bv/bin/python; export THR=4
until grep -q "CAPS DONE" /home/user/nine/caps.log; do sleep 5; done; sleep 20
while pgrep -f "build.sh people_wide" >/dev/null; do sleep 5; done
PCT=100 nice -n 5 $B pilot_set.py test wait:0 spot:0 home:.5 2>&1 | grep -E "^FR|Error:"; echo STILLS DONE
nice -n 5 $B pilot_set.py render clock 2>&1 | grep -E "^FR|Error:" | tail -n 1; echo CLOCK DONE
