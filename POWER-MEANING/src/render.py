#!/usr/bin/env python3
"""Frame-by-frame renderer: Playwright Chromium draws src/film.js at each film time (pure function of t) -> JPG sequence in /dev/shm/pm/out/<fmt>/.
usage: render.py h|v [--stills t1,t2,...] [--workers 3] [--range a,b]
Also writes production/caption_log_<fmt>.json (first frame each timed word was drawn vs its spoken onset)."""
import asyncio, base64, subprocess, functools, http.server, json, os, shutil, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import R, SHM, LF, FPS
from playwright.async_api import async_playwright
fmt = sys.argv[1]; A = sys.argv[2:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
SITE = SHM + '/site'; os.makedirs(SITE, exist_ok=True)
for src, name in ((R + '/src/film.js', 'film.js'), (R + '/src/page.html', 'page.html'), (LF + '/src/v8/glass.js', 'glass.js'), (LF + '/assets/typography/montserrat/Montserrat-VF.ttf', 'Montserrat-VF.ttf'),
                  (LF + '/assets/v8/stills/glass-bg-a.jpg', 'glass-bg-a.jpg'), (LF + '/assets/v8/stills/glass-bg-b.jpg', 'glass-bg-b.jpg'), (R + '/production/cues.json', 'cues.json'), (SHM + '/clips.json', 'clips.json')):
    if os.path.exists(src): shutil.copyfile(src, f'{SITE}/{name}')       # glass-bg stills are not used by page.html (it draws its own backdrop)
    elif 'glass-bg' not in name: raise FileNotFoundError(src)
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
    logs = []; LOGO = C['P'][23]['s'] - .62
    done = {i for i, _ in jobs if os.path.exists(f'{OUT}/{i:05d}.jpg')} if '--resume' in A else set()      # --resume: keep frames already on the RAM disk
    if done: print(f'  resuming: {len(done)} frames already rendered', flush=True)
    # the close (WebGL glass) is rendered by fresh pages of its own: software GL contexts do not survive the heavy 2D passes.
    # A page that crashes is replaced and its frame retried; every frame reports the caption marks it added, so no mark is lost.
    async def work(br, k, part):
        mine = [j for j in jobs if (j[1] >= LOGO) == bool(part) and j[0] not in done][k::NWK]
        if not mine: return
        pg = await br.new_page(viewport={'width': 400, 'height': 300})
        pg.on('console', lambda m: print('console:', m.text, m.location.get('url', '')[-50:]) if m.type == 'error' and 'INSUFFICIENT' not in m.text else None); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.on('crash', lambda *a: print('  PAGE CRASHED', flush=True))
        async def frames(route):                 # frames are fulfilled straight from the RAM disk: the tiny HTTP server stalls under bursts of ~1000 requests
            await route.fulfill(path=SHM + '/frames/' + route.request.url.split('/frames/', 1)[1].split('?')[0], content_type='image/jpeg')
        if '--http' not in A: await pg.route('**/frames/**', frames)      # --http: let the local server deliver the frames instead (slower; the 16:9 wall is stable that way)
        await pg.goto(f'http://127.0.0.1:{PORT}/page.html'); info = await pg.evaluate('f => boot(f)', fmt)
        for n, (i, t) in enumerate(mine):
            d, nw = await asyncio.wait_for(pg.evaluate('([t,q]) => frame(t,q)', [t, 0.95]), 75)      # a stalled page counts as a crash
            open(f'{OUT}/{i:05d}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1])); done.add(i); logs.append(nw)
            if k == 0 and n % 150 == 0: print(f'  {fmt} part{part} worker0 {n}/{len(mine)}', flush=True)
        await pg.close()
    async with async_playwright() as p:
        for attempt in range(40):
            if len(done) == len(jobs): break
            br = await p.chromium.launch(executable_path=os.environ.get('PW_CHROMIUM') or None, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas', '--disable-web-security'])
            try:
                for part in (0, 1): await asyncio.gather(*[work(br, k, part) for k in range(NWK)])
            except Exception as e:
                print(f'  renderer restarted after: {(str(e) or type(e).__name__).splitlines()[0][:90]} ({len(done)}/{len(jobs)} frames done)', flush=True)
            try: await br.close()
            except Exception: pass
        assert len(done) == len(jobs), f'only {len(done)} of {len(jobs)} frames rendered'
    if not stills:
        L = json.load(open(f'{R}/production/caption_log_{fmt}.json')) if '--resume' in A and os.path.exists(f'{R}/production/caption_log_{fmt}.json') else {}
        for lg in logs:
            for k, v in lg.items():
                if k not in L or v['first'] < L[k]['first']: L[k] = v
        json.dump(L, open(f'{R}/production/caption_log_{fmt}.json', 'w'), indent=0)
asyncio.run(main())
