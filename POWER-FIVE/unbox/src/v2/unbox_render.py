#!/usr/bin/env python3
"""Frame-by-frame renderer (Playwright Chromium, software GL). usage: render.py [--stills i1,i2,..] [--workers 2] [--range a,b] [--resume]
Frames -> /dev/shm/five-unbox/out/%05d.jpg ; stills -> production/progress/v2still_<frame>.jpg"""
import asyncio, base64, functools, glob, http.server, json, os, shutil, socketserver, sys, threading
from playwright.async_api import async_playwright
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); WS = os.path.dirname(os.path.dirname(R)); SHM = '/dev/shm/five-unbox2'; SITE = SHM + '/site'
CHROME = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell') + glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
A = sys.argv[1:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
os.makedirs(SITE, exist_ok=True)
for src, name in ((R + '/src/v2/film.js', 'film.js'), (R + '/src/v2/page.html', 'page.html'), (WS + '/POWER-LAUNCH-FILM/assets/vendor/three.module.min.js', 'three.module.min.js'), (WS + '/POWER-LAUNCH-FILM/assets/typography/montserrat/Montserrat-VF.ttf', 'Montserrat-VF.ttf')): shutil.copyfile(src, f'{SITE}/{name}')
import subprocess
os.makedirs(SITE + '/tex', exist_ok=True)
for n in ['Marble016_Color', 'Marble016_Roughness', 'Marble016_NormalGL', 'Paper001_NormalGL', 'Paper003_NormalGL', 'Cardboard004_NormalGL', 'Cardboard004_Roughness', 'Metal009_Roughness', 'Metal009_NormalGL', 'Smear004_Roughness', 'Fingerprints004_Opacity']: i, k = n.split('_'); shutil.copyfile(f'{R}/assets/tex/{i}/{i}_1K-JPG_{k}.jpg', f'{SITE}/tex/{n}.jpg')
if not os.path.exists(SITE + '/env.f32'): subprocess.run(['python3', R + '/src/v2/hdr.py', R + '/assets/hdri/studio_small_09_2k.hdr', SITE + '/env.f32'], check=True)
C = json.load(open(R + '/production/cues_v2.json')); NF = int(round(C['D'] * C['FPS']))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
stills = opt('--stills'); NWK = int(opt('--workers', 2))
if stills: jobs = [int(x) for x in stills.split(',')]; OUT = R + '/production/progress'; name = lambda i: f'{OUT}/v2still_{i:04d}.jpg'
else: a, b = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = list(range(a, b)); OUT = SHM + '/out'; name = lambda i: f'{OUT}/{i:05d}.jpg'
os.makedirs(OUT, exist_ok=True)
async def main():
    done = {i for i in jobs if os.path.exists(name(i))} if '--resume' in A else set()
    async def work(br, k):
        mine = [i for i in jobs if i not in done][k::NWK]
        if not mine: return
        pg = await br.new_page(viewport={'width': 400, 'height': 300}); pg.on('console', lambda m: print('console:', m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(f'http://127.0.0.1:{PORT}/page.html' + os.environ.get('UNBOX_Q', '')); await pg.wait_for_function('() => !!window.boot'); info = await pg.evaluate('c => boot(c)', C)
        if k == 0: print('  boot', info, flush=True)
        for n, i in enumerate(mine):
            d = await asyncio.wait_for(pg.evaluate('([i,q]) => frame(i,q)', [i, 0.93]), 120)
            open(name(i), 'wb').write(base64.b64decode(d.split(',', 1)[1])); done.add(i)
            if stills: print('   ms', i, round(await pg.evaluate('window.lastMs')), flush=True)
            if k == 0 and n % 50 == 0: print(f'  worker0 {n}/{len(mine)}', flush=True)
        await pg.close()
    async with async_playwright() as p:
        for attempt in range(3 if stills else 30):
            if len(done) == len(jobs): break
            ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-web-security']
            brs = [await p.chromium.launch(executable_path=CHROME, args=ARGS) for _ in range(NWK)]          # one browser (one software-GL process) per worker: they do not queue behind each other
            res = await asyncio.gather(*[work(brs[k], k) for k in range(NWK)], return_exceptions=True)
            for e in res:
                if isinstance(e, Exception): print(f'  renderer restarted after: {(str(e) or type(e).__name__).splitlines()[0][:200]} ({len(done)}/{len(jobs)})', flush=True)
            for br in brs:
                try: await br.close()
                except Exception: pass
        assert len(done) == len(jobs), f'only {len(done)} of {len(jobs)} frames rendered'
asyncio.run(main())
