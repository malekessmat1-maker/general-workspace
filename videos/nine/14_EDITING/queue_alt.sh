#!/bin/bash
# queue_alt.sh: clean masters and widescreen versions, one after another, politely. Skips what is already newer than its edit.
cd "$(dirname "$0")"; D=/home/user/nine/fin; L=/home/user/nine/alt.log
b(){ s=$1_$2${3:+_$3}; { [ $D/$s.mp4 -nt $1.py ] && [ -s $D/$s.qc ]; } || nice -n 6 ./build.sh $1 $2 $3 >> $L 2>&1; }
b people v clean; cp -u $D/people.wav $D/people_wide.wav; touch $D/people_wide.wav; b people_wide h
b dirt h; b sound h; b fabrika h; b mistake h
b dirt v clean; b mistake v clean; b fabrika v clean
echo "ALT DONE" >> $L
