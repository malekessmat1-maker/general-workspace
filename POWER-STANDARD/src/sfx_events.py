#!/usr/bin/env python3
"""Cue sheet -> verified editor-event timeline for the client's SFX pack engine (POWER_SFX_BOT_CLAUDE_PACK), then run its
engine/plan_and_render.py to render the SFX-only stem. Sparing on purpose: three cues, each a keyframe of an on-screen
action in src/film.js that fits the pack's own trigger rules (caption appears; non-caption element pops in).
The strike-through ticks are NOT pack cues (the pack's `click` is reserved for a visible cursor press): they are a voice of the score.
Outputs: production/sfx_events.json, production/sfx_plan.json, production/sfx_skip_report.md, /dev/shm/ps/audio/sfx_stem.wav"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, PACK, SHM
C = json.load(open(os.path.join(R, 'production/cues.json')))
FPS = 30; DUR = int(round(C['D'] * 1000)); SEED = os.environ.get('SFX_SEED', '11')
EV = [
    (C['stop'], 'popup', 'beat 5: the strip stops; the calibration ticks and the CUT label snap on at the hairline', {}),
    (C['word'], 'caption', 'beat 6: the caption word "word." snaps on in the clip and on the caption track', {}),
    (C['seal'], 'popup', 'beat 8: the CHECKED / POWER seal presses in', {}),
]
events = []
for i, (s, ty, ev, ex) in enumerate(EV):
    f = int(round(s * FPS))
    e = {'event_id': f'e{i+1:02d}_f{f:04d}', 'time_ms': int(round(f / FPS * 1000)), 'frame': f, 'fps': FPS, 'type': ty, 'source': 'editor', 'visual_evidence': ev}
    e.update(ex); events.append(e)
ep = os.path.join(R, 'production/sfx_events.json'); json.dump({'duration_ms': DUR, 'fps': FPS, 'events': events}, open(ep, 'w'), indent=1)
plan = os.path.join(R, 'production/sfx_plan.json'); stem = SHM + '/audio/sfx_stem.wav'
subprocess.run([sys.executable, os.path.join(PACK, 'engine/plan_and_render.py'), '--events', ep, '--plan', plan, '--stem', stem, '--duration-ms', str(DUR), '--seed', SEED], check=True, stdout=subprocess.DEVNULL)
p = json.load(open(plan)); byid = {e['event_id']: e for e in events}
L = ['# SFX placement + skip report (client pack engine, seed ' + SEED + ')', '', f"Accepted {p['summary']['accepted']} / {len(events)} events; overlaps detected: {p['summary']['overlaps_detected']}.", '',
     '| frame | event | category | asset | start ms | gain dB | evidence |', '|---:|---|---|---|---:|---:|---|']
for x in p['sfx_placements']:
    e = byid.get(x['event_id'], {}); L.append(f"| {e.get('frame','')} | {x['event_id']} | {x['category']} | {x['asset_id']} | {x['start_ms']} | {x['gain_db']} | {e.get('visual_evidence', x.get('notes',''))} |")
L += ['', '## Skipped by the engine (logged, not hidden)', '', '| event | reason | evidence |', '|---|---|---|']
for s in p['skipped_events']: L.append(f"| {s['event_id']} | {s['reason']} | {byid.get(s['event_id'], {}).get('visual_evidence', '')} |")
L += ['', 'The soft ticks on the six strike-throughs and the one-per-second clock pulse are part of the synthesised score stem (src/music.py), not SFX-pack cues: the pack reserves `click` for a visible cursor press.']
open(os.path.join(R, 'production/sfx_skip_report.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
