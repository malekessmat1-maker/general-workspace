#!/usr/bin/env bash
# render one shot with handles: idx f0 f1 force
cd "$(dirname "$0")"
read -r i f0 f1 force <<< "$*"
NOXF=1 SUB=5 FORCE=$force node render.js seg $f0 $f1 build/shots/shot$(printf %02d $i).mp4 > build/shots/log$i.txt 2>&1
