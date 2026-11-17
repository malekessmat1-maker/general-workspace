"""Single source of truth for the voice-over take. Swap the file (or set POWER_VO=/path/to/take.mp3) and run
`bash render.sh all`: words -> cues -> picture timing -> score -> SFX -> mix all follow it."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VO = os.environ.get('POWER_VO') or os.path.join(R, 'production/vo/VO-eleven.mp3')
SHM = '/dev/shm/mk'
PORT = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/portfolio'))
PACK = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'))
