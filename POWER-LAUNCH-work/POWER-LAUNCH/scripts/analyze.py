"""npm run analyze — probe every asset, write production/asset-manifest/manifest.csv and contact sheets.
Nothing is silently dropped: every file gets a row, with where it is used (or why it isn't, and where it could go)."""
import csv, json, os, subprocess
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COLS = ['filename', 'category', 'scene', 'type', 'resolution', 'aspect', 'duration', 'crop_notes', 'people_shown', 'consent_status', 'status']

PERSONAL = {
    'IMG_4601.jpeg': ('childhood', 'ACT2 A2_child', 'Letterbox bars trimmed (709x946 usable). Floating print, slow push.', 'Malek (child) + another child', 'YES (owner-confirmed); proof to file'),
    'IMG_2667.jpeg': ('childhood', 'ACT2 A2_cert → A2_clay', 'Bars trimmed. Push toward certificates; names unreadable at this resolution (no blur needed).', 'Malek (child) + another child', 'YES (owner-confirmed); proof to file'),
    'IMG_4541.jpeg': ('tennis', 'ACT3 A3_alone; clay macro in A2_clay; crops in A3_practice', 'Full-frame 16:9 Ken Burns; clay macro crop', 'Malek', 'Self'),
    'IMG_4532.jpeg': ('tennis', 'ACT3 A3_forehand, A3_practice crops, A3_wipe; closing slit', 'Ball at (18%,42%) frozen; micro push', 'Malek', 'Self'),
    'IMG_6423.jpeg': ('fitness', 'ACT4 A4_tread; closing slit', 'Bars trimmed; tight crop on legs/belt (upscaled — swap for original video if one exists)', 'Malek', 'Self'),
    '411E0E2A-BA47-49A6-9896-C5FF7D6BE587.jpeg': ('friends', 'ACT4 A4_gym', 'Floating print, warm hold', 'Malek + two friends', 'YES (owner-confirmed); proof to file'),
    'DSC_6327.jpeg': ('recognition', 'ACT5 A5_plaque, A5_reflect; closing slit', 'Starts tight on plaque (54%,43%), pulls out', 'Malek + event host', 'YES Supa Koto (owner-confirmed); photographer licence open'),
    'present_mirror_redtie.jpg': ('present', 'ACT5 A5_redtie', 'Tall print; push tie → collar; face kept out of frame (Device D); phone-case artwork blurred', 'Malek', 'Self'),
    'present_blackshirt_2026-07-18.jpg': ('present', 'ACT7 A7_face (first face reveal)', 'Bars trimmed at bottom; date stamp kept + glow', 'Malek', 'Self'),
    'partner_elevator.jpg': ('partner', 'END_ours, END_founded', 'Floating print in cool void', 'Malek + Yussuf Tamer', 'YES (owner-confirmed); proof to file'),
}


def img_info(p):
    im = Image.open(p); w, h = im.size
    return f'{w}x{h}', f'{w / h:.3f}'


def vid_info(p):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', p], capture_output=True, text=True).stdout
    d = json.loads(out or '{}'); s = (d.get('streams') or [{}])[0]
    w, h = s.get('width', 0), s.get('height', 0)
    return f'{w}x{h}', f'{(w / h) if h else 0:.3f}', d.get('format', {}).get('duration', '')


def sheet(files, out, label):
    if not files: return
    cols, cw, ch = 5, 380, 300
    S = Image.new('RGB', (cols * cw, ((len(files) + cols - 1) // cols) * ch), 'black'); d = ImageDraw.Draw(S)
    for i, f in enumerate(files):
        try:
            im = Image.open(f).convert('RGB'); im.thumbnail((cw - 10, ch - 30))
            S.paste(im, ((i % cols) * cw + 5, (i // cols) * ch + 5))
        except Exception:
            pass
        d.text(((i % cols) * cw + 5, (i // cols) * ch + ch - 20), os.path.basename(f)[:46], fill='white')
    S.save(out, quality=82)


def main():
    rows = []
    orig = os.path.join(ROOT, 'assets/personal/_originals')
    for fn in sorted(os.listdir(orig)):
        res, asp = img_info(os.path.join(orig, fn))
        cat, scene, crop, ppl, cons = PERSONAL.get(fn, ('?', 'UNUSED', '', '', ''))
        rows.append(dict(filename=f'assets/personal/_originals/{fn}', category=cat, scene=scene, type='photo', resolution=res, aspect=asp, crop_notes=crop, people_shown=ppl, consent_status=cons, status='IN FILM'))
    fdir = os.path.join(ROOT, 'assets/founders')
    have = json.load(open(os.path.join(ROOT, 'src/data/assets.json')))['founders']
    for k, v in have.items():
        rows.append(dict(filename=f'assets/founders/{k}', category='founders (Device A2)', scene='OPENING strobe + ACT1 cards + END credits', type='photo',
                         people_shown=k.split('_')[0].title(), consent_status='N/A public figure — RISK_ACCEPTED_BY_OWNER', status='IN FILM' if v else 'MISSING — Wikimedia 429; Places-only fallback in use'))
    for d, cat, scene in [('assets/website', 'website capture', 'ACT7'), ('assets/website/elements', 'website element', 'ACT7'), ('assets/personal/old-startups', 'old project (Era AI)', 'ACT6 stand-in')]:
        for fn in sorted(os.listdir(os.path.join(ROOT, d))):
            p = os.path.join(ROOT, d, fn)
            if os.path.isdir(p) or fn.endswith('.json'): continue
            if fn.endswith('.webm'):
                res, asp, dur = vid_info(p); rows.append(dict(filename=f'{d}/{fn}', category=cat, scene='reference (scroll tour, not cut in)', type='video', resolution=res, aspect=asp, duration=dur, status='REFERENCE'))
            else:
                res, asp = img_info(p); rows.append(dict(filename=f'{d}/{fn}', category=cat, scene=scene, type='screen capture', resolution=res, aspect=asp, status='IN FILM' if not fn.startswith(('intro', 'work_top', 'era_stylelab')) else 'NOT USED — contains third-party faces / reference only'))
    for s in json.load(open(os.path.join(ROOT, 'production/asset-manifest/standins.json')))['shots']:
        rows.append(dict(filename=f"STANDIN_{s['beat']}_{s['shot']}", category='STANDIN', scene=s['beat'], type='stand-in', crop_notes=s['standin'], status=f"STANDIN — replace with: {s['want']}"))
    os.makedirs(os.path.join(ROOT, 'production/asset-manifest'), exist_ok=True)
    with open(os.path.join(ROOT, 'production/asset-manifest/manifest.csv'), 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=COLS); w.writeheader(); [w.writerow({c: r.get(c, '') for c in COLS}) for r in rows]
    cs = os.path.join(ROOT, 'production/contact-sheets'); os.makedirs(cs, exist_ok=True)
    sheet([os.path.join(orig, f) for f in sorted(os.listdir(orig))], os.path.join(cs, 'personal_originals.jpg'), 'personal')
    sheet(sorted(os.path.join(ROOT, 'public/personal', f) for f in os.listdir(os.path.join(ROOT, 'public/personal'))), os.path.join(cs, 'personal_graded.jpg'), 'graded')
    sheet(sorted(os.path.join(ROOT, 'public/site/el', f) for f in os.listdir(os.path.join(ROOT, 'public/site/el'))), os.path.join(cs, 'website_elements.jpg'), 'site')
    sheet(sorted(os.path.join(ROOT, 'public/era', f) for f in os.listdir(os.path.join(ROOT, 'public/era')) if 'full' not in f), os.path.join(cs, 'old_projects_era.jpg'), 'era')
    sheet(sorted(os.path.join(ROOT, 'public/places', f) for f in os.listdir(os.path.join(ROOT, 'public/places'))), os.path.join(cs, 'places_rooms.jpg'), 'places')
    print(f'manifest: {len(rows)} rows; contact sheets in production/contact-sheets/')


if __name__ == '__main__':
    main()
