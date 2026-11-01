"""npm run photos — make graded WORKING COPIES of the personal photos + founder stills.
Originals in assets/personal/_originals/ are never modified.
- trims letterbox/pillarbox black bars (several originals are phone screenshots)
- gentle exposure / white-balance / contrast correction (classic tone ops, no AI, no invented detail)
- writes to assets/personal/<category>/ and public/personal/ (what Remotion reads)
- founders: converted to JPG, saved to public/founders/
"""
import json, os, shutil
from PIL import Image, ImageOps, ImageEnhance, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIG = os.path.join(ROOT, 'assets/personal/_originals')
MAP = {
    'IMG_4601.jpeg': 'childhood', 'IMG_2667.jpeg': 'childhood',
    'IMG_4541.jpeg': 'tennis', 'IMG_4532.jpeg': 'tennis',
    'IMG_6423.jpeg': 'fitness', '411E0E2A-BA47-49A6-9896-C5FF7D6BE587.jpeg': 'friends',
    'DSC_6327.jpeg': 'recognition', 'present_mirror_redtie.jpg': 'present',
    'present_blackshirt_2026-07-18.jpg': 'present', 'partner_elevator.jpg': 'partner',
}
# per-photo tone tweaks: (brightness, contrast, color, warmth)
TONE = {
    'IMG_4601.jpeg': (1.04, 1.05, 0.95, 0.03), 'IMG_2667.jpeg': (1.03, 1.05, 0.95, 0.03),
    'IMG_4541.jpeg': (0.98, 1.08, 1.0, 0.0), 'IMG_4532.jpeg': (0.98, 1.08, 1.0, 0.0),
    'IMG_6423.jpeg': (1.0, 1.06, 0.95, 0.0), 'DSC_6327.jpeg': (1.02, 1.04, 1.0, 0.0),
}


def trim_bars(im, thr=14):
    a = np.asarray(im.convert('L')).astype(np.float32)
    rows = np.where(a.mean(1) > thr)[0]
    cols = np.where(a.mean(0) > thr)[0]
    if len(rows) == 0 or len(cols) == 0:
        return im, (0, 0, im.width, im.height)
    box = (int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1)
    # only trim if a real bar (>2% of the dimension) exists
    if box[0] < im.width * 0.02 and box[1] < im.height * 0.02 and box[2] > im.width * 0.98 and box[3] > im.height * 0.98:
        return im, (0, 0, im.width, im.height)
    return im.crop(box), box


def tone(im, b=1.0, c=1.04, s=1.0, warm=0.0):
    im = ImageEnhance.Brightness(im).enhance(b)
    im = ImageEnhance.Contrast(im).enhance(c)
    im = ImageEnhance.Color(im).enhance(s)
    if warm:
        r, g, bl = im.split()
        r = r.point(lambda v: min(255, int(v * (1 + warm))))
        bl = bl.point(lambda v: int(v * (1 - warm)))
        im = Image.merge('RGB', (r, g, bl))
    return im


def main():
    report = {}
    os.makedirs(os.path.join(ROOT, 'public/personal'), exist_ok=True)
    for fn, cat in MAP.items():
        src = os.path.join(ORIG, fn)
        if not os.path.exists(src):
            report[fn] = 'MISSING'
            continue
        im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
        im, box = trim_bars(im)
        im = tone(im, *TONE.get(fn, (1.0, 1.03, 1.0, 0.0)))
        base = os.path.splitext(fn)[0]
        out_dir = os.path.join(ROOT, 'assets/personal', cat)
        os.makedirs(out_dir, exist_ok=True)
        im.save(os.path.join(out_dir, base + '_work.jpg'), quality=95)
        im.save(os.path.join(ROOT, 'public/personal', base + '.jpg'), quality=95)
        report[fn] = {'category': cat, 'trim_box': box, 'size': im.size}
    # founders
    fdir = os.path.join(ROOT, 'assets/founders')
    os.makedirs(os.path.join(ROOT, 'public/founders'), exist_ok=True)
    for fn in sorted(os.listdir(fdir)) if os.path.isdir(fdir) else []:
        if fn.endswith('.json') or os.path.getsize(os.path.join(fdir, fn)) == 0:
            continue
        im = Image.open(os.path.join(fdir, fn)).convert('RGB')
        im, box = trim_bars(im, thr=8)
        im.save(os.path.join(ROOT, 'public/founders', os.path.splitext(fn)[0] + '.jpg'), quality=95)
        report['founder:' + fn] = {'size': im.size}
    have = {k: os.path.exists(os.path.join(ROOT, 'public/founders', k + '.jpg')) for k in ('jobs_1984', 'gates_1977', 'zuckerberg_2005', 'musk_2006')}
    os.makedirs(os.path.join(ROOT, 'src/data'), exist_ok=True)
    json.dump({'founders': have}, open(os.path.join(ROOT, 'src/data/assets.json'), 'w'), indent=1)
    json.dump(report, open(os.path.join(ROOT, 'production/asset-manifest/photo_prep.json'), 'w'), indent=1)
    print(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
