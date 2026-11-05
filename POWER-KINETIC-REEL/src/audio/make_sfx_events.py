#!/usr/bin/env python3
"""Cue sheet (src/cues.json, frames @60) -> verified editor event timeline for the client's SFX engine
(POWER_SFX_BOT_CLAUDE_PACK spec/event_schema.json). Every event is an editor keyframe of an on-screen
action in this composition (source "editor"), with its frame and visual evidence; then runs the pack's
engine/plan_and_render.py to place sounds (collision-safe, shuffle-bag variation) and render the SFX stem.
Outputs: production/sfx_events.json, production/sfx_plan.json, production/sfx_skip_report.md,
assets/audio/sfx_stem.wav"""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PACK = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'))
d = json.load(open(os.path.join(R, 'src/cues.json')))
fps = d['fps']
events = []
for i, e in enumerate(d['sfx_events']):
    f = e['frame'] if 'frame' in e else d['cues'][e['cue']]
    ev = {'event_id': f"e{i+1:02d}_f{f:04d}", 'time_ms': int(round(f / fps * 1000)), 'frame': f, 'fps': fps,
          'type': e['type'], 'source': 'editor', 'visual_evidence': e['evidence'], 'cue': e.get('cue', f'frame {f}')}
    if 'color' in e: ev['color'] = e['color']
    events.append(ev)
timeline = {'duration_ms': 45000, 'fps': fps, 'events': events}
os.makedirs(os.path.join(R, 'production'), exist_ok=True)
ep = os.path.join(R, 'production/sfx_events.json')
json.dump(timeline, open(ep, 'w'), indent=1)
plan = os.path.join(R, 'production/sfx_plan.json')
stem = os.path.join(R, 'assets/audio/sfx_stem.wav')
subprocess.run([sys.executable, os.path.join(PACK, 'engine/plan_and_render.py'), '--events', ep, '--plan', plan, '--stem', stem,
                '--duration-ms', '45000', '--seed', '23'], check=True)
p = json.load(open(plan))
byid = {e['event_id']: e for e in events}
lines = ['# SFX placement + skip report (client pack engine, seed 23)', '',
         f"Accepted {p['summary']['accepted']} / {len(events)} events; overlaps detected: {p['summary']['overlaps_detected']}.", '',
         '| frame | event | category | asset | start ms | gain dB | evidence |', '|---:|---|---|---|---:|---:|---|']
for x in p['sfx_placements']:
    e = byid[x['event_id']]
    lines.append(f"| {e['frame']} | {x['event_id']} | {x['category']} | {x['asset_id']} | {x['start_ms']} | {x['gain_db']} | {e['visual_evidence']} |")
lines += ['', '## Skipped (by the engine, logged, not hidden)', '', '| frame | event | type | reason | evidence |', '|---:|---|---|---|---|']
for s in p['skipped_events']:
    e = byid.get(s['event_id'], {})
    lines.append(f"| {e.get('frame','?')} | {s['event_id']} | {e.get('type','?')} | {s['reason']} | {e.get('visual_evidence','')} |")
lines += ['', '## Usage by asset', '']
lines += [f"- {k}: {v}" for k, v in p['usage_by_asset'].items()]
open(os.path.join(R, 'production/sfx_skip_report.md'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
