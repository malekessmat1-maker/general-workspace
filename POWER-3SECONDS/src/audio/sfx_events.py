#!/usr/bin/env python3
"""Verified on-screen events (editor keyframes from src/film.js / src/main.js, 30 fps) -> the client's SFX pack engine
(POWER_SFX_BOT_CLAUDE_PACK/engine/plan_and_render.py: collision-safe, shuffle-bag variation) -> SFX-only stem.
Outputs production/sfx_events.json, production/sfx_plan.json, production/sfx_skip_report.md, assets/audio/sfx_stem.wav"""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PACK = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'))
C = json.load(open(os.path.join(R, 'production/cues.json')))['cues']
FPS, DUR = 30, int(C['duration'] * 1000)
SEED = os.environ.get('SFX_SEED', '3')
shat, end = C['at_power'] - 0.3, C['power_end'] - 0.31
EV = [  # (seconds, type, evidence, extra) -- each is the first animated frame of the action
    (shat, 'camera_transition', 'glass P shatters; camera rushes through the burst into the screen corridor (motion-blurred camera transition)', {}),
    (C['hooks'] - 0.12, 'popup', '3D type HOOKS flies in beside the hero screen', {}),
    (C['moves'] - 0.14, 'popup', '3D type MOVES sweeps in across the screen', {}),
    (C['growth'] + 0.25, 'multi_popup', 'screens multiply 1 -> 2 -> 4 -> 8 (coordinated burst of displays popping in)', {}),
    (C['compounds'] - 0.1, 'popup', '3D type COMPOUNDS rises letter by letter', {}),
    (C['for'], 'zoom', 'hard cut + fast push-in on the creators screen', {}),
    (C['streamers'] - 0.07, 'zoom', 'hard cut + fast push-in on the streamers screen (dutch)', {}),
    (C['brands'] - 0.06, 'zoom', 'hard cut + fast push-in on the brands screen', {}),
    (C['power_end'] - 0.02, 'popup', 'POWER wordmark pops in under the P-mark', {}),
    (C['now'] - 0.02, 'popup', 'NOW LIVE badge with red dot pops in', {}),
    (C['domain'] - 0.04, 'digital_typing', 'powerstudios.online types on letter by letter', {}),
]
events = []
for i, (s, ty, ev, ex) in enumerate(EV):
    f = int(round(s * FPS))
    e = {'event_id': f'e{i+1:02d}_f{f:04d}', 'time_ms': int(round(f / FPS * 1000)), 'frame': f, 'fps': FPS, 'type': ty, 'source': 'editor', 'visual_evidence': ev}
    e.update(ex); events.append(e)
ep = os.path.join(R, 'production/sfx_events.json')
json.dump({'duration_ms': DUR, 'fps': FPS, 'events': events}, open(ep, 'w'), indent=1)
plan = os.path.join(R, 'production/sfx_plan.json'); stem = os.path.join(R, 'assets/audio/sfx_stem.wav')
subprocess.run([sys.executable, os.path.join(PACK, 'engine/plan_and_render.py'), '--events', ep, '--plan', plan, '--stem', stem,
                '--duration-ms', str(DUR), '--seed', SEED], check=True, stdout=subprocess.DEVNULL)
p = json.load(open(plan)); byid = {e['event_id']: e for e in events}
L = ['# SFX placement + skip report (client pack engine, seed ' + SEED + ')', '',
     f"Accepted {p['summary']['accepted']} / {len(events)} events; overlaps detected: {p['summary']['overlaps_detected']}.", '',
     'Not sounded by design: the three numeral slams, "Gone", the freeze and the flip are carried by the score (no pack category fits; silence over a false positive).', '',
     '| frame | event | category | asset | start ms | gain dB | evidence |', '|---:|---|---|---|---:|---:|---|']
for x in p['sfx_placements']:
    e = byid.get(x['event_id'], {})
    L.append(f"| {e.get('frame','')} | {x['event_id']} | {x['category']} | {x['asset_id']} | {x['start_ms']} | {x['gain_db']} | {e.get('visual_evidence', '')} |")
L += ['', '## Skipped by the engine', '', '| event | reason | evidence |', '|---|---|---|']
for s in p['skipped_events']:
    L.append(f"| {s['event_id']} | {s['reason']} | {byid.get(s['event_id'], {}).get('visual_evidence', '')} |")
open(os.path.join(R, 'production/sfx_skip_report.md'), 'w').write('\n'.join(L) + '\n')
print('\n'.join(L))
