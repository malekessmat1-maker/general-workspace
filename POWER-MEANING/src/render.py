#!/usr/bin/env python3
"""Frame-by-frame renderer: Playwright Chromium draws src/film.js at each film time (pure function of t) -> JPG sequence in /dev/shm/pm/out/<fmt>/.
usage: render.py h|v [--stills t1,t2,...] [--workers 3] [--range a,b]
Also writes production/caption_log_<fmt>.json (first frame each timed word was drawn vs its spoken onset)."""
import asyncio, base64, functools, http.server, json, os, shutil, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM, LF, FPS
from playwright.async_api import async_playwright
fmt = sys.argv[1]; A = sys.argv[2:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
SITE = SHM + '/site'; os.makedirs(SITE, exist_ok=True)
for src, name in ((R + '/src/film.js', 'film.js'), (R + '/src/page.html', 'page.html'), (LF + '/src/v8/glass.js', 'glass.js'), (LF + '/assets/typography/montserrat/Montserrat-VF.ttf', 'Montserrat-VF.ttf'),
                  (LF + '/assets/v8/stills/glass-bg-a.jpg', 'glass-bg-a.jpg'), (LF + '/assets/v8/stills/glass-bg-b.jpg', 'glass-bg-b.jpg'), (R + '/production/cues.json', 'cues.json'), (SHM + '/clips.json', 'clips.json')):
    shutil.copyfile(src, f'{SITE}/{name}')
if not os.path.exists(SITE + '/frames'): os.symlink(SHM + '/frames', SITE + '/frames')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
C = json.load(open(R + '/production/cues.json')); NF = int(round(C['D'] * FPS))
stills = opt('--stills'); NWK = int(opt('--workers', 3))
if stills: jobs = [(i, float(x)) for i, x in enumerate(stills.split(','))]; OUT = opt('--out', f'{SHM}/stills_{fmt}')
else:
    a, b = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = [(i, i / FPS) for i in range(a, b)]; OUT = f'{SHM}/out/{fmt}'
os.makedirs(OUT, exist_ok=True)
async def main():
    logs = []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas', '--disable-web-security'])
        LOGO = C['P'][23]['s'] - .62                      # the close (WebGL glass) is rendered by fresh pages of its own: software GL contexts do not survive the heavy 2D passes
        async def work(k, part):
            pg = await br.new_page(viewport={'width': 400, 'height': 300})
            pg.on('console', lambda m: print('console:', m.text, m.location.get('url', '')[-50:]) if m.type == 'error' and 'INSUFFICIENT' not in m.text else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
            await pg.goto(f'http://127.0.0.1:{PORT}/page.html'); info = await pg.evaluate('f => boot(f)', fmt)
            if k == 0 and part == 0: print(info, flush=True)
            mine = [j for j in jobs if (j[1] >= LOGO) == bool(part)][k::NWK]
            for n, (i, t) in enumerate(mine):
                d = await pg.evaluate('([t,q]) => frame(t,q)', [t, 0.95])
                open(f'{OUT}/{i:05d}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
                if k == 0 and n % 150 == 0: print(f'  {fmt} part{part} worker0 {n}/{len(mine)}', flush=True)
            logs.append(await pg.evaluate('film.LOG')); await pg.close()
        for part in (0, 1): await asyncio.gather(*[work(k, part) for k in range(NWK)])
        await br.close()
    if not stills:
        L = {}
        for lg in logs:
            for k, v in lg.items():
                if k not in L or v['first'] < L[k]['first']: L[k] = v
        json.dump(L, open(f'{R}/production/caption_log_{fmt}.json', 'w'), indent=0)
asyncio.run(main())
