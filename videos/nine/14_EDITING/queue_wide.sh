#!/bin/bash
# queue_wide.sh: the widescreen shots of "Hidden" and "He asks about the car", politely, in the background
cd "$(dirname "$0")/scenes"; B=/home/user/supakoto/r3/bv/bin/python; L=/home/user/nine/wide.log
r(){ THR=3 nice -n 12 $B wide.py "$@" 2>&1 | grep --line-buffered -E "^FR|Error [^o]|Error:|Traceback" >> $L; }
r lc render hero cover pull; r covered render salon0 remote nish salon1; r street render
echo "WIDE DONE" >> $L
