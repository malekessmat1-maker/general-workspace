#!/bin/bash
# run.sh : render every film named in $L/queue.txt (it can grow while this runs), two Blender workers side by side.
# Frames are claimed with lock files, so a restart carries on where it stopped.
cd "$(dirname "$0")"; V=/home/user/supakoto/r3/bv/bin/python; L=/home/user/supakoto/r4/out; n=1; idle=0
while [ $idle -lt 720 ]; do
  f=$(sed -n ${n}p $L/queue.txt); [ -z "$f" ] && { idle=$((idle+1)); sleep 5; continue; }; idle=0; n=$((n+1)); [ -e $L/$f.done ] && continue
  mkdir -p $L/$f; rm -f $L/$f/*.lock
  (sleep 4; $V ${f}3d.py render > $L/$f.w2 2>&1) & $V ${f}3d.py render > $L/$f.w1 2>&1; wait; touch $L/$f.done
done
