"""npm run swap — replace stand-ins with your own footage.
Drop a clip into assets/personal/incoming/ named after the shot (see production/asset-manifest/standins.json),
e.g. ACT3_serve.mov or ACT4_typing.mp4. This script:
  1. matches it to a shot (name or alias), probes it with ffprobe,
  2. makes a 1080p H.264 proxy in public/footage/<shot>.mp4 (original kept untouched in assets/personal/power-development/…),
  3. records it in src/data/footage.json — the scene for that beat now plays your clip instead of the stand-in,
  4. logs the change in production/asset-manifest/swap-log.md and updates MISSING_ASSETS.md status.
Then re-render: npm run preview
"""
import json, os, shutil, subprocess, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INC = os.path.join(ROOT, 'assets/personal/incoming')
KEEP = os.path.join(ROOT, 'assets/personal/power-development/received')
PUB = os.path.join(ROOT, 'public/footage')
DATA = os.path.join(ROOT, 'src/data/footage.json')
VIDEO = ('.mov', '.mp4', '.m4v', '.mkv', '.webm')


def probe(p):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', p], capture_output=True, text=True).stdout
    return json.loads(out or '{}')


def main():
    shots = json.load(open(os.path.join(ROOT, 'production/asset-manifest/standins.json')))['shots']
    lookup = {}
    for s in shots:
        for n in [s['shot']] + s['aliases']:
            lookup[n.lower()] = s
    footage = json.load(open(DATA)) if os.path.exists(DATA) else {}
    os.makedirs(PUB, exist_ok=True); os.makedirs(KEEP, exist_ok=True)
    log = []
    for fn in sorted(os.listdir(INC)) if os.path.isdir(INC) else []:
        base, ext = os.path.splitext(fn)
        if ext.lower() not in VIDEO:
            continue
        s = lookup.get(base.lower())
        if not s:
            log.append(f'SKIPPED {fn}: name does not match any shot (see standins.json)')
            continue
        src = os.path.join(INC, fn)
        info = probe(src)
        dst = os.path.join(PUB, s['shot'] + '.mp4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30',
                        '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', dst], check=True)
        shutil.move(src, os.path.join(KEEP, fn))
        dur = float(info.get('format', {}).get('duration', 0) or 0)
        footage[s['shot']] = {'file': f"footage/{s['shot']}.mp4", 'beat': s['beat'], 'source': fn, 'duration': round(dur, 2), 'swapped': datetime.datetime.now().isoformat(timespec='seconds')}
        log.append(f"SWAPPED {s['shot']} ({s['beat']}) ← {fn} ({dur:.1f}s); stand-in retired: {s['standin']}")
    json.dump(footage, open(DATA, 'w'), indent=1)
    with open(os.path.join(ROOT, 'production/asset-manifest/swap-log.md'), 'a') as fh:
        fh.write(f"\n## swap {datetime.datetime.now().isoformat(timespec='seconds')}\n" + ('\n'.join('- ' + l for l in log) if log else '- nothing new in incoming/') + '\n')
    print('\n'.join(log) or 'Nothing to swap. Drop clips into assets/personal/incoming/ named like ACT3_serve.mov')
    if any(l.startswith('SWAPPED') for l in log):
        print('Now run: npm run preview')


if __name__ == '__main__':
    main()
