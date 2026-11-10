#!/usr/bin/env python3
"""On-screen events (emitted by build.py from the composition's own keyframes) -> the client's SFX pack engine
(POWER_SFX_BOT_CLAUDE_PACK/engine/plan_and_render.py: pack assets only, shuffle-bag variation, no overlaps) -> SFX stem.
Outputs production/sfx_events.json, production/sfx_plan.json, production/sfx_report.md, /dev/shm/btb/audio/sfx_stem.wav"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
PD = os.environ.get('BTB_PROD', os.path.join(R, 'production')); E = json.load(open(os.path.join(PD, 'events-16x9.json'))); DUR = E['duration_ms']; SEED = os.environ.get('SFX_SEED', '7')
events = []
for i, e in enumerate(E['events']):
    f = int(round(e['t'] * FPS)); events.append({'event_id': f'e{i + 1:02d}_f{f:04d}', 'time_ms': int(round(f / FPS * 1000)), 'frame': f, 'fps': FPS, 'type': e['type'], 'source': 'editor', 'visual_evidence': e['why']})
ep = os.path.join(PD, 'sfx_events.json'); json.dump({'duration_ms': DUR, 'fps': FPS, 'events': events}, open(ep, 'w'), indent=1)
plan = os.path.join(PD, 'sfx_plan.json'); stem = os.environ.get('BTB_AUDIO', SHM + '/audio/') + 'sfx_stem.wav'
subprocess.run([sys.executable, os.path.join(PACK, 'engine/plan_and_render.py'), '--events', ep, '--plan', plan, '--stem', stem, '--duration-ms', str(DUR), '--seed', SEED], check=True, stdout=subprocess.DEVNULL)
p = json.load(open(plan)); byid = {e['event_id']: e for e in events}
L = [f'# SFX placement + skip report (client pack engine, seed {SEED})', '', f"Accepted {p['summary']['accepted']} / {len(events)} events; overlaps detected: {p['summary']['overlaps_detected']}.", '',
     '| frame | event | category | asset | start ms | gain dB | on-screen evidence |', '|---:|---|---|---|---:|---:|---|']
for x in p['sfx_placements']:
    e = byid.get(x['event_id'], {}); L.append(f"| {e.get('frame', '')} | {x['event_id']} | {x['category']} | {x['asset_id']} | {x['start_ms']} | {x['gain_db']} | {e.get('visual_evidence', '')} |")
L += ['', '## Skipped by the engine (logged, not hidden)', '', '| event | reason | evidence |', '|---|---|---|']
for s in p['skipped_events']: L.append(f"| {s['event_id']} | {s['reason']} | {byid.get(s['event_id'], {}).get('visual_evidence', '')} |")
open(os.path.join(PD, 'sfx_report.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))
