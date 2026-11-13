"""Paths. Everything heavy lives in /dev/shm/pm (RAM disk, wiped on restart; render.sh rebuilds it)."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHM = '/dev/shm/pm'
CF = '/dev/shm/cf'
LF = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM'))
PORT = LF + '/assets/portfolio'
PACK = LF + '/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'
VO = R + '/production/vo/VO.mp3'
DECOY = R + '/production/vo/decoy-announcer.mp3'
FPS = 30
