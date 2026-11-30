#!/usr/bin/env python3
"""Verify each Mixkit clip on its OWN page (the page must carry this clip's media id and the "Stock Video Free License" label, not
"Restricted"), then download it (or hard-link the copy already in the repo). Writes WORK/stock/verified.json. usage: mixkit_fetch.py"""
import json, os, re, subprocess, html, time
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
WORK = '/home/user/tools/era-v2-work'; OUT = WORK + '/stock'; os.makedirs(OUT, exist_ok=True)
LOCAL = '/home/user/general-workspace/POWER-FIVE/explain/assets/footage'
CLIPS = {  # id: page slug
    '1793': 'cellphone-under-a-lamp-1793', '44074': 'close-shot-of-a-guy-editing-a-video-on-a-44074', '41266': 'hands-of-a-person-typing-on-an-editing-keyboard-41266',
    '28886': 'analog-wall-clock-on-a-black-background-in-a-closed-28886', '28901': 'sand-falling-from-an-hourglass-on-a-black-background-28901',
    '51602': 'a-young-gamer-in-front-of-a-pc-monitor-with-51602', '100069': 'smartphone-with-a-green-screen-on-a-desk-setup-100069',
    '2948': 'people-recording-a-podcast-in-a-studio-2948', '41274': 'youtube-editing-on-a-workstation-41274', '41273': None,
    '23148': 'young-creatives-making-working-on-video-editing-23148', '8813': 'young-team-brainstorms-ideas-with-sticky-notes-8813',
    '39854': 'exhausted-man-working-in-an-office-overtime-39854', '25575': 'young-very-frustrated-woman-in-front-of-her-computer-25575',
    '45922': 'young-businessman-overwhelmed-with-paperwork-45922', '5601': 'stressed-businessman-rubs-eyes-while-working-on-laptop-5601',
    '45923': 'close-up-of-a-tall-stack-of-papers-on-a-45923', '50768': 'a-young-man-takes-a-sip-of-coffee-while-scrolling-50768',
}
res = json.load(open(OUT + '/verified.json')) if os.path.exists(OUT + '/verified.json') else {}
for i, slug in CLIPS.items():
    if res.get(i, {}).get('ok') and os.path.exists(f'{OUT}/mixkit-{i}.mp4'): continue
    if slug is None:                                        # find the page by searching the category the clip came from
        s = subprocess.run(['curl', '-sS', '-A', UA, 'https://mixkit.co/free-stock-video/youtube/'], capture_output=True, text=True).stdout
        m = re.search(r'/free-stock-video/([a-z0-9-]*-%s)/' % i, s); slug = m.group(1) if m else None
        if not slug: print(i, 'no page found'); continue
    page = f'https://mixkit.co/free-stock-video/{slug}/'
    s = subprocess.run(['curl', '-sS', '-A', UA, page], capture_output=True, text=True).stdout
    t = re.search(r'<title>(.*?)</title>', s, re.S); title = html.unescape(t.group(1)).split('|')[0].strip() if t else ''
    free = 'Stock Video Free License' in s or 'license/#videoFree' in s; restricted = 'Restricted License' in s and not free
    own = f'/videos/{i}/' in s or f'video_items/{i}/' in s
    urls = re.findall(r'https://assets\.mixkit\.co/[^"\' ]*?%s[^"\' ]*?\.mp4' % i, s)
    ok = free and not restricted and own
    res[i] = dict(id=i, page=page, title=title, free_license=free, restricted=restricted, own_media_on_page=own, ok=ok, checked='2026-11-30')
    print(i, 'FREE' if ok else 'NOT OK', title[:70], flush=True)
    f = f'{OUT}/mixkit-{i}.mp4'
    if ok and not os.path.exists(f):
        if os.path.exists(f'{LOCAL}/mixkit-{i}.mp4') and os.path.getsize(f'{LOCAL}/mixkit-{i}.mp4') > 100000: os.link(f'{LOCAL}/mixkit-{i}.mp4', f)
        else:
            u = sorted(urls, key=lambda u: ('1080' not in u, '720' not in u))
            u = u[0] if u else f'https://assets.mixkit.co/videos/{i}/{i}-1080.mp4'
            subprocess.run(['curl', '-sS', '-A', UA, '-o', f, u]); res[i]['file_url'] = u
    time.sleep(.8)
json.dump(res, open(OUT + '/verified.json', 'w'), indent=1)
