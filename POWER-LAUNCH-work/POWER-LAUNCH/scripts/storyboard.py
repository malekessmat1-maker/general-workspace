"""python3 -I scripts/storyboard.py — production/storyboard/STORYBOARD.md from the live timeline (run after vo:sync)."""
import json, os, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
t = json.loads(subprocess.run(['node', os.path.join(ROOT, 'scripts/timeline_dump.mjs')], capture_output=True, text=True, check=True).stdout)
json.dump(t, open(os.path.join(ROOT, 'production/storyboard/timeline.json'), 'w'))
vo = {p['id']: p for p in json.load(open(os.path.join(ROOT, 'src/data/vo-map.json')))['parts']}
PIC = {'OPEN': 'Slit → founder/Places strobe → 9:16 → 3D push-through → garage', 'A1_garage': '3D garage, lamp, dust; typewriter card', 'A1_office': '3D office, CRT glow', 'A1_dorm': '3D dorm, laptop light', 'A1_warehouse': '3D warehouse, single spot',
       'A1_none': '4-frame flash of all prints → NONE OF THEM WERE FAMOUS YET.', 'A1_silence': 'Black', 'A1_cairo': 'Black, 3D ball drops & bounces → A BEDROOM. CAIRO. 2026.',
       'A2_child': 'IMG_4601 floating print, warm', 'A2_cert': 'IMG_2667 print, push to certificates', 'A2_clay': 'Paper → clay macro; a 3D ball rolls in and settles on the line', 'A3_alone': 'IMG_4541 slow push',
       'A3_forehand': 'CUT on impact: IMG_4532, ball frozen', 'A3_practice': '[PH] detail crops on impacts', 'A3_wipe': '3D ball flies at camera → iris', 'A4_tread': 'IMG_6423 tight, iris open',
       'A4_keys': '[PH] code-built keyboard (match cut on rhythm)', 'A4_notes': '[PH] notebook: maths/physics + German', 'A4_gym': 'Gym print, warm', 'A5_redtie': 'Red-tie print, tie → collar (face held back)',
       'A5_plaque': 'DSC_6327 tight on plaque → pull out', 'A5_reflect': 'Push into plaque → dark screen', 'A6_scroll': '[PH] Era AI scroll', 'A6_hover1': '[PH] hovers "Publish" → cut away', 'A6_tabs': '[PH] Era AI tabs',
       'A6_hover2': '[PH] hovers "Deploy" longer → cut; low third', 'A6_close': '[PH] window closes', 'A6_silence': 'Black — MUSIC DROPOUT #1', 'A6_line': 'Black', 'A7_butthis': 'BUT THIS TIME…',
       'A7_decide': 'I DECIDED TO STOP WAITING. (black, heartbeat)', 'A7_click': '[PH] Deploy — it clicks; AND START BUILDING.', 'A7_shatter': 'Glass shatters → shards → POWER mark → ball drops in as O',
       'A7_face': 'FIRST FACE: present_blackshirt, date stamp glows', 'A7_type': 'Site copy in 3D type', 'A7_ba': 'Before/After Raw→Light→Medium→Complex', 'A7_services': 'Six service panels fly past',
       'A7_work': 'Chess (Blender) → BOOST → portal', 'A7_logo': 'Logo hero', 'END_drop': 'Black — MUSIC DROPOUT #2', 'END_some': 'SOME IDEAS NEVER MADE IT OUTSIDE MY HEAD.', 'END_will': 'THIS ONE WILL. (particles)',
       'END_logo': 'POWER + sonic logo', 'END_ours': 'Elevator print: Malek & Yussuf — "This is ours."', 'END_founded': 'FOUNDED BY MALEK ESSMAT & YUSSUF TAMER', 'END_url': 'power-studio.vercel.app · CHAPTER 01 · credits', 'END_slit': 'Collapse to slit, MY moments strobe, line out'}
tc = lambda f: f"{int(f / 30 // 60)}:{f / 30 % 60:05.2f}"
L = ['# Storyboard (generated from src/timeline.ts — merged script v1.1)', '', f"Total: **{tc(t['total'])}** ({t['total']} frames @30fps). Stills: `production/contact-sheets/`.", '', '| # | Beat | In | Dur | Picture | VO |', '|---|---|---|---|---|---|']
for i, b in enumerate(t['beats']):
    L.append(f"| {i + 1} | {b['id']} | {tc(b['from'])} | {b['dur'] / 30:.1f}s | {PIC.get(b['id'], '')} | {' / '.join(vo[v['id']]['text'] for v in b['vo'])} |")
open(os.path.join(ROOT, 'production/storyboard/STORYBOARD.md'), 'w').write('\n'.join(L) + '\n'); print('storyboard:', len(t['beats']), 'beats', tc(t['total']))
