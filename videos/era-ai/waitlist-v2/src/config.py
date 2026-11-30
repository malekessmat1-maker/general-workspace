"""ERA waitlist v2 (four POV films): shared paths + per-film settings loader. Heavy media lives in WORK (on disk)."""
import os, glob, json, importlib, sys
SRC = os.path.dirname(os.path.abspath(__file__))
FILM_DIR = os.path.dirname(SRC)                                # videos/era-ai/waitlist-v2
WS = os.path.abspath(FILM_DIR + '/../../..')                   # repo root
WORK = '/home/user/tools/era-v2-work'
V1WORK = '/home/user/tools/era-waitlist-work'
FOOT = WS + '/videos/era-ai/concepts/_footage'
GEN = V1WORK + '/gen'                                          # the v1 Higgsfield generations (reused, no new credits)
STOCK = WORK + '/stock'                                        # Mixkit (verified, see stock/verified.json)
SLOTS = WORK + '/slots'                                        # swappable hero shots (one file per slot; see SLOTS.md)
FONTS = V1WORK + '/fonts'
SFX1 = WS + '/POWER-MEANING/production/sfx-gen'
SFX2 = WS + '/POWER-FIVE/sfx2'
EXPORTS = FILM_DIR + '/exports'
NOTES = FILM_DIR + '/notes'
FPS = 30
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
VENV = WORK + '/venv-vs/bin/python'
WHISPER_HF = V1WORK + '/hf'                                    # faster-whisper "small" (already downloaded for v1)
# shared footage -> JPG sequences in WORK/frames/<name> (30 fps): name, file, trim in, trim out, speed, max box
CLIPS = [
    ('raw', FOOT + '/f00-raw-slow.mp4', 0, 3.4, 1.0, '1280:720'),
    ('graded', FOOT + '/f01-graded.mp4', 0, 1.3, 1.0, '1280:720'),
    ('rawwipe', FOOT + '/f02-rawwipe.mp4', 0, 3.1, 1.0, '1280:720'),
    ('looks', FOOT + '/f03-looks.mp4', 0, 5.3, 1.0, '1280:720'),
    ('askedit', FOOT + '/f04-askedit.mp4', 0, 6.2, 1.0, '1280:720'),
    ('tiktok', FOOT + '/f07-tiktok.mp4', 0, 2.6, 1.0, '540:962'),
    ('neon', FOOT + '/f09-neon.mp4', 0, 3.4, 1.0, '960:540'),
    ('mono', FOOT + '/f10-mono.mp4', 0, 3.0, 1.0, '960:540'),
    ('hero16', SLOTS + '/hero16.mp4', 0, 4.04, 1.0, '1920:1080'),     # slot: the generated 16:9 shot (placeholder = v1 jellyfish)
    ('hero9', SLOTS + '/hero9.mp4', 0, 4.04, 1.0, '720:1280'),        # slot: generated 9:16 shot (placeholder = v1 jellyfish 9:16)
    ('surf', SLOTS + '/surf.mp4', 0, 3.04, 1.0, '720:1280'),          # slot: generated 9:16 surfer (placeholder = v1)
    ('desk', SLOTS + '/A-desk.mp4', 0, 6.0, 1.0, '1920:1080'),        # slot A: 2 AM desk, hands on keyboard (placeholder = Mixkit 44074)
    ('phone', SLOTS + '/A-phone.mp4', 0, 5.0, 1.0, '1080:1920'),      # slot A: phone lighting up under a lamp (placeholder = Mixkit 1793)
    ('clock', STOCK + '/mixkit-28886.mp4', 0, 6.0, 1.0, '1280:720'),
    ('podcast', STOCK + '/mixkit-2948.mp4', 0, 8.0, 1.0, '1280:720'),
    ('typing', STOCK + '/mixkit-41266.mp4', 2, 8.0, 1.0, '1280:720'),
    ('team', STOCK + '/mixkit-23148.mp4', 0, 12.0, 1.0, '1280:720'),
    ('frust', STOCK + '/mixkit-25575.mp4', 0, 12.0, 1.0, '1280:720'),
    ('overtime', STOCK + '/mixkit-39854.mp4', 0, 10.0, 1.0, '720:1280'),
    ('paper', STOCK + '/mixkit-45922.mp4', 0, 10.0, 1.0, '1280:720'),
    ('sticky', STOCK + '/mixkit-8813.mp4', 0, 6.0, 1.0, '1280:720'),
    ('rubeyes', STOCK + '/mixkit-5601.mp4', 0, 10.0, 1.0, '1280:720'),
    ('hourglass', STOCK + '/mixkit-28901.mp4', 0, 8.0, 1.0, '720:1280'),
    ('editor', STOCK + '/mixkit-41274.mp4', 0, 10.0, 1.0, '1280:720'),
]
STILLS = [(f'h{i}', f'{GEN}/h_{i}.png', 'crop=1216:684:64:34') for i in range(4)] + [(f'v{i}', f'{GEN}/v_{i}.png', None) for i in range(4)] + [('surf', f'{GEN}/surf.png', None)]
def film(F):
    """per-film module films/<F>.py (VO plan, music, effects)"""
    sys.path.insert(0, SRC + '/films'); return importlib.import_module(F)
def fwork(F): d = f'{WORK}/{F}'; os.makedirs(d, exist_ok=True); return d
def lines(F): return json.load(open(f'{SRC}/films/{F}_lines.json'))
