#!/bin/bash
# finish.sh FILM... : wait for each film's frames, then finish it
cd "$(dirname "$0")"; L=/home/user/supakoto/r4/out; for f in "$@"; do until [ -e $L/$f.done ]; do sleep 5; done; ./film.sh $f; done
