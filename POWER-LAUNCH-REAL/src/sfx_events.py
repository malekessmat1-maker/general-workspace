#!/usr/bin/env python3
"""Cue sheet -> verified editor-event timeline for the client's SFX pack engine (POWER_SFX_BOT_CLAUDE_PACK),
then run its engine/plan_and_render.py (collision-safe, shuffle-bag variation) to render the SFX-only stem.
Every event is a keyframe of an on-screen action in src/timeline.js (source "editor", 30 fps).
Outputs: production/sfx_events.json, production/sfx_plan.json, production/sfx_skip_report.md, /dev/shm/pw/audio/sfx_stem.wav"""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACK = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'))
FPS, DUR = 30, 33400
SEED = os.environ.get('SFX_SEED', '7')
EV = [  # (seconds, type, evidence, extra)
    (3.46, 'retention_zoom', 'camera dives from the wall of uploads into the RAW_0001 tile', {}),
    (8.62, 'type_switch', 'full-frame raw shrinks into the editor program monitor; timeline slides up', {}),
    (11.10, 'click', 'razor cursor presses on the clip (cut 1)', {}),
    (11.25, 'click', 'razor cursor presses on the clip (cut 2)', {}),
    (11.40, 'click', 'razor cursor presses on the clip (cut 3)', {}),
    (11.55, 'click', 'razor cursor presses on the clip (cut 4)', {}),
    (12.38, 'caption', 'first caption word WITHOUT pops on', {'color': 'white'}),
    (13.02, 'caption', 'yellow highlight word WATCH pops on', {'color': 'yellow'}),
    (15.08, 'retention_zoom', 'punch-in zoom on the speaker', {}),
    (15.24, 'popup', 'lower third IMAN / IAG MEDIA slides in', {'sequence_id': 'move_gfx'}),
    (15.42, 'popup', 'callout FIRST WATCH / AGE 8 pops on', {'sequence_id': 'move_gfx'}),
    (16.46, 'popup', '9:16 and 1:1 versions pop out beside the 16:9', {}),
    (16.85, 'multi_popup', 'wall of phones and feeds pops in (12 cards, staggered)', {}),
    (20.20, 'camera_transition', 'whip-pan: split screen whips out with motion blur, montage whips in', {}),
    (21.34, 'popup', 'THIS IS POWER title pops in on the cut', {}),
    (25.30, 'popup', 'EDITING slams in', {}),
    (25.92, 'popup', 'MOTION slams in', {}),
    (26.67, 'popup', 'GROWTH slams in', {}),
    (28.42, 'popup', 'NOW LIVE badge pops in', {}),
    (29.32, 'typing', 'powerstudios.online types on letter by letter', {}),
]
events = []
for i, (s, ty, ev, ex) in enumerate(EV):
    f = int(round(s * FPS))
    e = {'event_id': f'e{i+1:02d}_f{f:04d}', 'time_ms': int(round(f / FPS * 1000)), 'frame': f, 'fps': FPS,
         'type': ty, 'source': 'editor', 'visual_evidence': ev}
    e.update(ex); events.append(e)
ep = os.path.join(R, 'production/sfx_events.json')
json.dump({'duration_ms': DUR, 'fps': FPS, 'events': events}, open(ep, 'w'), indent=1)
plan = os.path.join(R, 'production/sfx_plan.json'); stem = '/dev/shm/pw/audio/sfx_stem.wav'
subprocess.run([sys.executable, os.path.join(PACK, 'engine/plan_and_render.py'), '--events', ep, '--plan', plan, '--stem', stem,
                '--duration-ms', str(DUR), '--seed', SEED], check=True, stdout=subprocess.DEVNULL)
p = json.load(open(plan)); byid = {e['event_id']: e for e in events}
L = ['# SFX placement + skip report (client pack engine, seed ' + SEED + ')', '',
     f"Accepted {p['summary']['accepted']} / {len(events)} events; overlaps detected: {p['summary']['overlaps_detected']}.", '',
     '| frame | event | category | asset | start ms | gain dB | evidence |', '|---:|---|---|---|---:|---:|---|']
for x in p['sfx_placements']:
    e = byid.get(x['event_id'], {})
    L.append(f"| {e.get('frame','')} | {x['event_id']} | {x['category']} | {x['asset_id']} | {x['start_ms']} | {x['gain_db']} | {e.get('visual_evidence', x.get('notes',''))} |")
L += ['', '## Skipped by the engine (logged, not hidden)', '', '| event | reason | evidence |', '|---|---|---|']
for s in p['skipped_events']:
    L.append(f"| {s['event_id']} | {s['reason']} | {byid.get(s['event_id'], {}).get('visual_evidence', '')} |")
open(os.path.join(R, 'production/sfx_skip_report.md'), 'w').write('\n'.join(L) + '\n')
print('\n'.join(L))
