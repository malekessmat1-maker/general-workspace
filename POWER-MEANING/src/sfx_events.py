#!/usr/bin/env python3
"""Picture keyframes -> verified editor-event timeline for the client's SFX pack engine (POWER_SFX_BOT_CLAUDE_PACK/engine/plan_and_render.py),
which plans (cooldowns, no overlap, variant rotation) and renders the SFX-only stem. Every event is a keyframe of an on-screen action in src/film.js.
No other sound effects exist in the film; hits and risers belong to the score (src/music.py).
Outputs: production/sfx_events.json, production/sfx_plan.json, production/sfx_report.md, /dev/shm/pm/audio/sfx_stem.wav"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, PACK, SHM, FPS
from times import *
DUR = int(round(D * 1000)); SEED = os.environ.get('SFX_SEED', '7')
EV = [
    (GLITCH, 'glitch_transition', 'decoy: the fake ad tears into slices (glitch) for 6 frames, then cuts to black; the stem is muted from the cut on'),
    ((W0, 'camera_transition', 'mirror: cut from the subway carriage into the wall of look-alike ads, camera pulling back') if SUB else (WALL0, 'multi_popup', 'mirror: look-alike ad tiles appear')),
    (SAME[0], 'zoom', 'mirror: every tile re-cuts and the camera punches in on the first Same'),
    (SAME[2], 'zoom', 'mirror: every tile re-cuts and the camera punches in on the third Same'),
    (on(7, 2), 'popup', 'waste: the yellow MORE EFFECTS beam shoots out toward camera'),
    (P(8)['s'] - .25, 'camera_transition', 'waste: whip from the budget beams to the wall of screens'),
    (TF0, 'camera_transition', 'waste to turn: the camera flies into the last lit screen, which becomes the footage'),
    (TA + .45, 'digital_typing', 'turn: the generic first line types onto the footage'),
    (P(13)['s'] - .05, 'camera_transition', 'turn: cut from the scrolling thumb to the macro eye') if os.path.isfile(SHM + '/gen/eye.mp4') else None,
    (TB + .30, 'popup', 'turn: the statement SAME FOOTAGE. pops in above the second take'),
    (TZ, 'zoom', 'turn: retention zoom into the footage once the new first line has landed'),
    (TC, 'zoom', 'turn: layout switch to the large side-by-side comparison'),
    (on(16, 0), 'caption', 'claim: the title word Curiosity. lands'),
    (on(17, 0), 'caption', 'claim: the title word Recognition. lands'),
    (on(18, 0), 'caption', 'claim: the title word Meaning. lands'),
    (on(24, 1), 'popup', 'close: the POWER wordmark sets under the glass mark'),
]
events = []; EV = sorted([x for x in EV if x])
for i, (s, ty, ev) in enumerate(EV):
    f = int(round(s * FPS)); events.append({'event_id': f'e{i+1:02d}_f{f:04d}', 'time_ms': int(round(f / FPS * 1000)), 'frame': f, 'fps': FPS, 'type': ty, 'source': 'editor', 'visual_evidence': ev})
ep = R + '/production/sfx_events.json'; json.dump({'duration_ms': DUR, 'fps': FPS, 'events': events}, open(ep, 'w'), indent=1)
plan = R + '/production/sfx_plan.json'; stem = SHM + '/audio/sfx_stem.wav'
subprocess.run([sys.executable, PACK + '/engine/plan_and_render.py', '--events', ep, '--plan', plan, '--stem', stem, '--duration-ms', str(DUR), '--seed', SEED], check=True, stdout=subprocess.DEVNULL)
p = json.load(open(plan)); byid = {e['event_id']: e for e in events}
Lr = ['# SFX placement report (client pack engine, seed ' + SEED + ')', '', f"Accepted {p['summary']['accepted']} of {len(events)} events; overlaps detected: {p['summary']['overlaps_detected']}.", '',
      '| frame | event | category | asset | start ms | gain dB | on-screen evidence |', '|---:|---|---|---|---:|---:|---|']
for x in p['sfx_placements']:
    e = byid.get(x['event_id'], {}); Lr.append(f"| {e.get('frame','')} | {x['event_id']} | {x['category']} | {x['asset_id']} | {x['start_ms']} | {x['gain_db']} | {e.get('visual_evidence', x.get('notes',''))} |")
Lr += ['', '## Skipped by the engine', '', '| event | reason | evidence |', '|---|---|---|']
for s in p['skipped_events']: Lr.append(f"| {s['event_id']} | {s['reason']} | {byid.get(s['event_id'], {}).get('visual_evidence', '')} |")
open(R + '/production/sfx_report.md', 'w').write('\n'.join(Lr) + '\n'); print('\n'.join(Lr))
