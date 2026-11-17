"""Paths. Heavy intermediates live in /dev/shm/six (RAM disk, wiped on restart; render.sh rebuilds it)."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHM = '/dev/shm/six'
LF = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM'))
PORT = LF + '/assets/portfolio'
GEN = R + '/assets/gen'
SFX = R + '/production/audio/sfx'
MUSIC = R + '/production/audio/music_score.mp3'
VO = R + '/production/vo/VO.mp3'
THREE = os.path.abspath(os.path.join(R, '../videos/era-ai/level-one/assets/vendor/three-pkg/build/three.module.min.js'))
FPS = 30
