#!/bin/bash
# exports made before captions stopped overlapping, made again
cd "$(dirname "$0")"
for x in "ask v" "dirt v" "dirt h" "people v" "mistake v"; do ./build.sh $x; done; echo CAPS DONE
