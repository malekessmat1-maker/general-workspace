#!/usr/bin/env python3
"""Frame-by-frame renderer: Playwright Chromium draws src/film.js at each film time -> JPG sequence in /dev/shm/five-<film>/out/.
usage: render.py [--stills t1,t2,... --out dir] [--workers 2] [--range a,b] [--resume]"""
import asyncio, base64, functools, http.server, json, os, shutil, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *
from playwright.async_api import async_playwright
A = sys.argv[1:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
SITE = SHM + '/site'; os.makedirs(SITE, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
for src in [HERE + "/film.js", HERE + "/stage3d.js", HERE + "/page.html", FONT, CUES] + EXTRA:
    shutil.copyfile(src, SITE + '/' + ('cues.json' if src == CUES else os.path.basename(src)))
for d in LINKS:
    if not os.path.exists(f'{SITE}/{os.path.basename(d)}'): os.symlink(d, f'{SITE}/{os.path.basename(d)}')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
NF = int(round(D * FPS)); stills = opt('--stills'); NWK = int(opt('--workers', 2))
if stills: jobs = [(i, float(x)) for i, x in enumerate(stills.split(','))]; OUT = opt('--out', SHM + '/stills')
else: a, b = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = [(i, i / FPS) for i in range(a, b)]; OUT = SHM + '/out'
os.makedirs(OUT, exist_ok=True)
async def main():
    done = {i for i, _ in jobs if os.path.exists(f'{OUT}/{i:05d}.jpg')} if '--resume' in A else set()
    async def work(br, k):
        mine = [j for j in jobs if j[0] not in done][k::NWK]
        if not mine: return
        pg = await br.new_page(viewport={'width': 400, 'height': 300})
        pg.on('console', lambda m: print('console:', m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(f"http://127.0.0.1:{PORT}/page.html"); await pg.wait_for_function("!!window.boot && !!window.frame", timeout=60000); await pg.evaluate("boot()")
        for n, (i, t) in enumerate(mine):
            d = await asyncio.wait_for(pg.evaluate('([t,q]) => frame(t,q)', [t, 0.93]), 120)
            open(f'{OUT}/{i:05d}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1])); done.add(i)
            if k == 0 and n % 100 == 0: print(f'  worker0 {n}/{len(mine)}', flush=True)
        await pg.close()
    async with async_playwright() as p:
        if '--dump' in A:
            br = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas']); pg = await br.new_page(); await pg.goto(f'http://127.0.0.1:{PORT}/page.html'); await pg.wait_for_function('!!window.boot && !!window.frame', timeout=60000); await pg.evaluate('boot()')
            json.dump(await pg.evaluate(os.environ.get('EXPR', '(async()=>{for(let t=0;t<%s;t+=0.25) await frame(t,0.3); return statements()})()' % D)), open(os.environ.get('DUMPTO', CLACKS), 'w')); await br.close(); print('statements dumped'); return
        for attempt in range(30):
            if len(done) == len(jobs): break
            br = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas', '--disable-web-security'])
            try: await asyncio.gather(*[work(br, k) for k in range(NWK)])
            except Exception as e: print(f'  renderer restarted after: {(str(e) or type(e).__name__).splitlines()[0][:120]} ({len(done)}/{len(jobs)})', flush=True)
            try: await br.close()
            except Exception: pass
        assert len(done) == len(jobs), f'only {len(done)} of {len(jobs)} frames rendered'
asyncio.run(main())
