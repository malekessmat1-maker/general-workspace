#!/bin/bash
# the counting shot's chair area over the frames already rendered, then the large stills again
cd "$(dirname "$0")/scenes"; B=/home/user/supakoto/r3/bv/bin/python; export THR=4; R=/home/user/nine/raw/pilot
$B pilot_set.py render clockc 2>&1 | grep -E "^FR|Error:" | tail -n 1; echo CHAIR DONE
PCT=100 $B pilot_set.py test wait:0 home:.5 2>&1 | grep -E "^FR|Error:"; echo STILLS DONE
python3 clock_join.py; echo JOIN DONE
