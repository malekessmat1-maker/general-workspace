#!/usr/bin/env python3
"""Cue sheet -> verified editor-event timeline for the client's SFX pack engine (POWER_SFX_BOT_CLAUDE_PACK), then run its
engine/plan_and_render.py (collision-safe, shuffle-bag variation) to render the SFX-only stem. Every event is a keyframe of an
on-screen action in src/film.js (source "editor", 30 fps). Nothing here is synthesised or fetched: pack assets only.
Outputs: production/sfx_events.json, production/sfx_plan.json, production/sfx_skip_report.md, /dev/shm/mk/audio/sfx_stem.wav"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, PACK, SHM
C = json.load(open(os.path.join(R, 'production/cues.json')))
FPS = 30; DUR = int(round(C['D'] * 1000)); SEED = os.environ.get('SFX_SEED', '11')
EV = [  # (seconds, type, evidence, extra)
    (0.22, 'typing', 'FADE IN: / scene heading type on, letter by letter', {}),
    (C['type'][0][1] - 0.06, 'typing', 'the action line "This video doesn’t exist yet." types on with the VO', {}),
    (C['cut'], 'multi_popup', 'hard cut: six panels drop into the timeline strip (staggered cluster)', {}),
    (C['pop'], 'popup', 'the six clips fold up into paper dioramas', {}),
    (C['push'], 'retention_zoom', 'camera pushes into the hero diorama until its footage fills the frame', {}),
    (C['ink'] + 0.32, 'popup', 'the red dot of the P-mark pops on', {}),
    (C['live'], 'popup', 'NOW LIVE badge pops in', {}),
    (C['domain'], 'typing', 'powerstudios.online types on letter by letter', {}),
    (C['fadeout'], 'typing', 'FADE OUT. types on the script page', {}),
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
L += ['', 'Room tone and pencil-on-paper are not in the pack; they are part of the synthesised score stem (src/music.py), not SFX-pack cues.']
open(os.path.join(R, 'production/sfx_skip_report.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
