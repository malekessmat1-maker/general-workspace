#!/bin/bash
# caption-free frames of every shot for every voice, a few at a time.  pilot_render.sh WORKERS "A B C" [shot names to leave for later]
cd "$(dirname "$0")"; O=${OUT:-/home/user/nine/pp}; mkdir -p "$O"
for v in $2; do mkdir -p $O/$v; while read n a d; do case " $3 " in *" ${n%%_*} "*) continue;; esac; [ -s $O/$v/$n.mp4 ] || echo "$v $n $a $d"; done < <(VOICE=$v python3 pilot.py list | grep ^s); done > $O/jobs.txt
one(){ set -- $1; b=$(python3 -c "print(round($3+round($4*30)/30,4))"); CLEAN=1 VOICE=$1 OMP_NUM_THREADS=1 python3 pilot.py pic $3 $b $O/$1/$2.part.mp4 && mv $O/$1/$2.part.mp4 $O/$1/$2.mp4 && echo "ok $1 $2"; }; export -f one; export O
xargs -P $1 -d '\n' -I{} bash -c 'one "{}"' < $O/jobs.txt; echo RENDERED
