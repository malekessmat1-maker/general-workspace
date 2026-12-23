#!/bin/bash
# queue_alt2.sh: when the first queue is done, the wide "Distance" and the caption-free masters of the last three films
cd "$(dirname "$0")"; L=/home/user/nine/alt2.log; until grep -q "ALT DONE" /home/user/nine/alt.log; do sleep 10; done
for x in "distance h" "distance v clean" "covered v clean" "ask v clean" "sound v clean"; do nice -n 6 ./build.sh $x >> $L 2>&1; done; echo "ALT2 DONE" >> $L
