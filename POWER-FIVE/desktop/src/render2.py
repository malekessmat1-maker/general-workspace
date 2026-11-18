#!/usr/bin/env python3
"""Frame-by-frame renderer: Playwright Chromium screenshots src/film2.html at each film time (pure function of t) -> JPG sequence in /dev/shm/five-desktop2/out.
usage: render.py [--stills t1,t2,...] [--workers 2] [--range a,b] [--resume]   Also writes production/cues2.json (the picture events the mix places sounds on)."""
import asyncio, functools, glob, http.server, json, os, shutil, socketserver, sys, threading
from playwright.async_api import async_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHM = '/dev/shm/five-desktop2'; SITE = SHM + '/site'; FPS = 30
CHROME = (glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome') + glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell'))[0]
A = sys.argv[1:]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
shutil.copyfile(R + '/src/film2.html', SITE + '/film2.html')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
NWK = int(opt('--workers', 2)); stills = opt('--stills')
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--disable-web-security', '--force-device-scale-factor=1', '--font-render-hinting=none'])
        pg = await br.new_page(viewport={'width': 1920, 'height': 1080}); pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True)); pg.on('console', lambda m: print('console', m.text) if m.type=='error' else None); await pg.goto(f'http://127.0.0.1:{PORT}/film2.html'); info = await pg.evaluate('boot()'); await pg.close()
        json.dump(info, open(R + '/production/cues2.json', 'w')); NF = int(round(info['D'] * FPS))
        if stills: jobs = [(i, float(x)) for i, x in enumerate(stills.split(','))]; OUT = opt('--out', SHM + '/stills')
        else: a, b = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = [(i, i / FPS) for i in range(a, b)]; OUT = SHM + '/out'
        os.makedirs(OUT, exist_ok=True)
        done = {i for i, _ in jobs if os.path.exists(f'{OUT}/{i:05d}.jpg')} if '--resume' in A else set()
        async def work(k):
            mine = [j for j in jobs if j[0] not in done][k::NWK]
            if not mine: return
            pg = await br.new_page(viewport={'width': 1920, 'height': 1080}); pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
            await pg.goto(f'http://127.0.0.1:{PORT}/film2.html'); await pg.evaluate('boot()')
            for n, (i, t) in enumerate(mine):
                await asyncio.wait_for(pg.evaluate('t => frame(t)', t), 60)
                await pg.screenshot(path=f'{OUT}/{i:05d}.jpg', type='jpeg', quality=94); done.add(i)
                if k == 0 and n % 100 == 0: print(f'  worker0 {n}/{len(mine)}', flush=True)
            await pg.close()
        for attempt in range(8):
            if len(done) == len(jobs): break
            try: await asyncio.gather(*[work(k) for k in range(NWK)])
            except Exception as e:
                print('  retry after:', str(e).splitlines()[0][:100], flush=True)
                try: await br.close()
                except Exception: pass
                br = await p.chromium.launch(executable_path=CHROME, args=['--disable-web-security', '--force-device-scale-factor=1', '--font-render-hinting=none'])
        assert len(done) == len(jobs); await br.close()
asyncio.run(main())
