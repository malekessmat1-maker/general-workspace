#!/usr/bin/env python3
"""Frame-by-frame renderer: Playwright Chromium draws film.js at each film time -> JPG sequence in WORK/out-<ar>/.
usage: render.py --ar 9x16|16x9 [--stills t1,t2,... --out dir] [--workers 2] [--range a,b] [--resume]"""
import asyncio, base64, functools, http.server, os, shutil, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *
from playwright.async_api import async_playwright
A = sys.argv[1:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
ARX = opt('--ar', '16x9'); SITE = f'{WORK}/site'; os.makedirs(SITE, exist_ok=True)
for src in [SRC + '/film.js', SRC + '/page.html', CUES]: shutil.copyfile(src, SITE + '/' + os.path.basename(src))
for d in [WORK + '/frames', WORK1 + '/fonts']:
    if not os.path.exists(f'{SITE}/{os.path.basename(d)}'): os.symlink(d, f'{SITE}/{os.path.basename(d)}')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
NF = int(round(D * FPS)); stills = opt('--stills'); NWK = int(opt('--workers', 2))
if stills: jobs = [(i, float(x)) for i, x in enumerate(stills.split(','))]; OUT = opt('--out', f'{WORK}/stills-{ARX}')
else: a, b = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = [(i, i / FPS) for i in range(a, b)]; OUT = f'{WORK}/out-{ARX}'
os.makedirs(OUT, exist_ok=True)
ARGS = ['--disable-gpu', '--disable-web-security', '--font-render-hinting=none']
async def main():
    done = {i for i, _ in jobs if os.path.exists(f'{OUT}/{i:05d}.jpg')} if '--resume' in A else set()
    async def work(br, k):
        mine = [j for j in jobs if j[0] not in done][k::NWK]
        if not mine: return
        pg = await br.new_page(viewport={'width': 400, 'height': 300})
        pg.on('console', lambda m: print('console:', m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(f'http://127.0.0.1:{PORT}/page.html?ar={ARX}'); await pg.evaluate("boot()")
        for n, (i, t) in enumerate(mine):
            d = await asyncio.wait_for(pg.evaluate('([t,q]) => frame(t,q)', [t, 0.93]), 120)
            tmp = f'{OUT}/{i:05d}.tmp'; open(tmp, 'wb').write(base64.b64decode(d.split(',', 1)[1])); os.replace(tmp, f'{OUT}/{i:05d}.jpg'); done.add(i)
            if k == 0 and n % 100 == 0: print(f'  {ARX} worker0 {n}/{len(mine)}', flush=True)
        await pg.close()
    async with async_playwright() as p:
        for attempt in range(30):
            if len(done) == len(jobs): break
            br = await p.chromium.launch(executable_path=CHROME, args=ARGS)
            try: await asyncio.gather(*[work(br, k) for k in range(NWK)])
            except Exception as e: print(f'  renderer restarted after: {(str(e) or type(e).__name__).splitlines()[0][:160]} ({len(done)}/{len(jobs)})', flush=True)
            try: await br.close()
            except Exception: pass
        assert len(done) == len(jobs), f'only {len(done)} of {len(jobs)} frames rendered'
asyncio.run(main())
