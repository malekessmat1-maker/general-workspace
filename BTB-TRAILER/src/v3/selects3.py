#!/usr/bin/env python3
"""Write production/v2/SELECTS-v2.md: final script with timecodes, designed vs footage, slot list."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3'))
from edit3 import *
C = json.load(open(os.path.join(PROD, 'cues.json'))); K = C['clips']; tc = lambda s: f'{int(s // 60):02d}:{s % 60:05.2f}'
SPK = {'guest': 'Anna Grigorovich', 'jana': 'Jana Kamel', 'host': 'Jana Kamel'}; rows = []
def line(n, pic): c = K[n]; rows.append((c['t'], f"| {c['t']:05.2f}-{c['end']:05.2f} | {'EP' if c['src'] == 'ep' else 'INTRO'} {tc(c['in'])}-{tc(c['out'])} | {SPK[c['cam']]} | {re.sub(r'[*/]', '', TEXT[n]).replace('  ', ' ')} | {pic} |"))
def card(t, d, txt, what): rows.append((t, f"| {t:05.2f}-{t + d:05.2f} | designed | - | *{txt}* | {what} |"))
card(C['open'][0], 2.0, OPEN[0], 'chalk line on black over slot (a) hall'); card(C['open'][1], K['risk']['t'] - C['open'][1], OPEN[1], 'chalk line on black over slot (a) hall')
P = {'risk': 'footage, sync (smash cut, 2.39:1)', 'study': 'footage, sync, framed card on the course-catalogue page (designed) + slot (c) laptop inset', 'many': 'footage, sync, polaroid on the exam paper (designed, on slot (d) desk)',
     'why': 'footage, sync, card on oxblood', 'biz': 'footage, sync', 'boot': 'footage, sync (16:9: our slate "Bootstrap" card covers the episode\'s own card)', 'inv': 'footage, sync', 'job': 'footage, sync, no music',
     'heart': 'footage, sync, no music', 'gave': 'footage, sync, green glow removed per frame', 'notjust': 'voice over a montage of muted interview flashes + slot (e) street, big word cards (designed)',
     'welcome': 'voice over the title reveal (designed: logo on oxblood)', 'start': 'footage, sync (the button)', 'student': 'footage, sync then held frame, on the end card (designed)'}
for n in C['order']: line(n, P[n])
for c in C['cards']: card(c['t'], c['d'], c['text'], 'trailer card on a drum hit')
for l in C['lessons']: card(l['t'], l['d'], f"LESSON {l['num']} - {l['title']}", 'chalkboard lesson card over slot (b) chalk')
card(C['sub'] - 0.25, C['D'] - C['sub'] + 0.25, 'CLASS IS IN SESSION. / Subscribe', 'end card, cursor clicks the button')
L = ['# v2 "THE CLASS THEY NEVER TAUGHT": final script', '', f"Total {C['D']:.2f} s. EP = episode 1, INTRO = intro video; source times mm:ss.ss.", '', '| trailer | source | speaker | line / card | picture |', '|---|---|---|---|---|'] + [r for _, r in sorted(rows)]
L += ['', f"Micro-flashes (3-5 frames, muted, between lessons and on the title cards) and montage cuts come from: " + ', '.join(f"EP {tc(t)} ({cam})" for _, t, cam in FLASH) + '.', '',
      '## Generated-footage slots (set a clip path in src/v2/edit2.py SLOTS, then `rm /dev/shm/btb/m2/done && bash render2.sh all`)', '', '| slot | brief | where it plays (fixed window) | designed fallback now rendering |', '|---|---|---|---|',
      f"| hall | empty lecture hall at dusk, slow dolly | 00.00-{K['risk']['t']:05.2f}, full frame, darkened behind the two opening lines | graphic dusk lecture hall (SVG) |",
      '| chalk | chalk writing on a green board, macro | background of the five lesson cards (0.7-1.0 s each, darkened) | generated slate chalkboard texture |',
      '| laptop | student\'s hands on a laptop at night, code on screen | 2.6 s inset window on Jana\'s card from "learning how to build things" | designed code-editor window |',
      f"| exam | exam paper on a wooden desk, top-down, pen rolling | {C['exam']:05.2f}-{C['exam_end']:05.2f}, the desk under our exam paper | generated wood desk texture |",
      '| street | German city street, golden hour, shallow focus | two 0.5 s cuts of the closing montage | plain oxblood card with a ring |', '',
      '## Exam questions (source)', ''] + [f'- Q{i + 1}. {q} ({src})' for i, (q, src) in enumerate(EXAM)]
L += ['', '## Names on screen', '- "Jana Kamel" (exam paper name, lower third "JANA KAMEL / Student · Computer Engineering": name from the intro lower third; "Student / Computer Engineering" from the intro\'s own label "STUDENT / Computer Engineering").',
      '- Wordmark "Behind the Business / with Jana Kamel": cut from the intro end card. No guest name appears on screen in v2.']
open(os.path.join(PROD, 'SELECTS-v2.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L[4:6 + len(rows)]))
