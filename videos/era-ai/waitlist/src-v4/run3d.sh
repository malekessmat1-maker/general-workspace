#!/bin/bash
# Builds and renders every Blender shot, in order, resumable (frames on disk are skipped). Run detached:
#   setsid nohup bash src-v4/run3d.sh > $WORK/r3d/run.log 2>&1 &
# Then post3d.py turns the RGBA PNGs into bloomed WebP sequences for the HTML film (WORK/frames/3d/<shot>/).
WORK=/home/user/tools/era-v4-work; BL=/home/user/tools/blender/blender-4.5.17-linux-x64/blender; SRC=$(cd "$(dirname "$0")" && pwd)
cd /tmp
for spec in "hook --ar 16x9:hook16x9" "hook --ar 9x16:hook9x16" "lock --var A:lockA" "lock --var B:lockB" "mark:mark"; do
  args=${spec%%:*}; name=${spec##*:}
  [ -s $WORK/blend/$name.blend ] || $BL -b --factory-startup -P $SRC/build3d.py -- --shot $args 2>&1 | grep --line-buffered -E "BUILD|Error|Traceback"
  t0=$(date +%s); $BL -b $WORK/blend/$name.blend -P $SRC/render3d.py -- $WORK/r3d/$name 2>&1 | grep --line-buffered -E "FRAME|Error|Traceback"
  echo "SHOT $name done in $(( $(date +%s) - t0 )) s"
done
echo ALLDONE
