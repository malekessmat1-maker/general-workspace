#!/usr/bin/env python3
"""Frame-by-frame renderer (Playwright Chromium, CPU canvas). usage: render.py [--stills i1,i2,..] [--workers 3] [--range a,b] [--resume]
Frames -> /dev/shm/five-explain/out3/%05d.jpg ; stills -> production/progress/v3still_<frame>.jpg"""
import asyncio, base64, functools, glob, http.server, json, os, shutil, socketserver, sys, threading
from playwright.async_api import async_playwright
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R)); SHM = '/dev/shm/five-explain'; SITE = SHM + '/site3'
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
A = sys.argv[1:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
os.makedirs(SITE, exist_ok=True)
LIB = '/usr/share/fonts/truetype/liberation/'
for src, name in ((R + '/src/v3/film.js', 'film.js'), (R + '/src/v3/page.html', 'page.html'), (WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf', 'Montserrat-VF.ttf'),
                  (LIB + 'LiberationSans-Regular.ttf', 'LiberationSans-Regular.ttf'), (LIB + 'LiberationSans-Bold.ttf', 'LiberationSans-Bold.ttf')): shutil.copyfile(src, f'{SITE}/{name}')
C = json.load(open(R + '/production/v3_shots.json')); C['captions'] = json.load(open(R + '/production/v3_captions.json')); C['quads'] = json.load(open(SITE + '/quads.json')); NF = int(round(C['D'] * C['FPS']))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
stills = opt('--stills'); NWK = int(opt('--workers', 3))
if stills: jobs = [int(x) for x in stills.split(',')]; OUT = R + '/production/progress'; name = lambda i: f'{OUT}/v3still_{i:04d}.jpg'
else: a, b = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = list(range(a, b)); OUT = SHM + '/out3'; name = lambda i: f'{OUT}/{i:05d}.jpg'
os.makedirs(OUT, exist_ok=True)
async def main():
    done = {i for i in jobs if os.path.exists(name(i))} if '--resume' in A else set()
    async def work(br, k):
        mine = [i for i in jobs if i not in done][k::NWK]
        if not mine: return
        pg = await br.new_page(viewport={'width': 400, 'height': 300}); pg.on('console', lambda m: print('console:', m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(f'http://127.0.0.1:{PORT}/page.html'); await pg.wait_for_function('() => !!window.boot'); info = await pg.evaluate('c => boot(c)', C)
        if k == 0: print('  boot', info, flush=True)
        for n, i in enumerate(mine):
            d = await asyncio.wait_for(pg.evaluate('([i,q]) => frame(i,q)', [i, 0.94]), 120)
            open(name(i), 'wb').write(base64.b64decode(d.split(',', 1)[1])); done.add(i)
            if stills: print('   ms', i, round(await pg.evaluate('window.lastMs')), flush=True)
            if k == 0 and n % 100 == 0: print(f'  worker0 {n}/{len(mine)}', flush=True)
        await pg.close()
    async with async_playwright() as p:
        for attempt in range(3 if stills else 30):
            if len(done) == len(jobs): break
            br = await p.chromium.launch(executable_path=CHROME, args=['--disable-gpu', '--disable-web-security'])
            try: await asyncio.gather(*[work(br, k) for k in range(min(NWK, len(jobs)))])
            except Exception as e: print(f'  renderer restarted after: {(str(e) or type(e).__name__).splitlines()[0][:200]} ({len(done)}/{len(jobs)})', flush=True)
            try: await br.close()
            except Exception: pass
        assert len(done) == len(jobs), f'only {len(done)} of {len(jobs)} frames rendered'
asyncio.run(main())
