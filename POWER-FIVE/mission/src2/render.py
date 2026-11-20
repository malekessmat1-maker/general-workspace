#!/usr/bin/env python3
"""Frame renderer for both stages (Playwright Chromium, software GL).
  render.py game [--only pass,pass] [--stills pass:i,pass:i --out dir]   stage A: gameplay passes -> SHM/game/<pass>/%04d.jpg (drop pass also writes chips.json)
  render.py film [--stills t,t --out dir] [--range a,b]                   stage B: the film -> SHM/out/%05d.jpg
common: --workers 2 --resume"""
import asyncio, base64, functools, http.server, json, os, shutil, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *
from playwright.async_api import async_playwright
A = sys.argv[1:]; MODE = A[0]
def opt(k, d=None): return A[A.index(k) + 1] if k in A else d
SITE = SHM + '/site'; os.makedirs(SITE, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__))
for src in [HERE + '/' + f for f in ('film.js', 'game.js', 'world.js', 'hud.js', 'page.html', 'game.html')] + [R + '/assets/' + f for f in ('Anton-400.ttf', 'BarlowCondensed-600.ttf', 'BarlowCondensed-700.ttf', 'Bungee-400.ttf')] + [THREE + '/build/three.module.min.js', THREE + '/examples/jsm/loaders/RGBELoader.js', CUES, SHM + '/tracks.json']:
    if os.path.exists(src): shutil.copyfile(src, SITE + '/' + ('cues.json' if src == CUES else os.path.basename(src)))
for d, n in ((SHM + '/frames', 'frames'), (SHM + '/game', 'game'), (TEXD, 'tex')):
    os.makedirs(d, exist_ok=True)
    if not os.path.lexists(f'{SITE}/{n}'): os.symlink(d, f'{SITE}/{n}')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address = True; daemon_threads = True; request_queue_size = 1024
srv = TS(('127.0.0.1', 0), functools.partial(Q, directory=SITE)); PORT = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
PASSES = dict(stream=118, clip=68, cal=68, drop=35, aerial=44)
NWK = int(opt('--workers', 2)); stills = opt('--stills')
if MODE == 'game':
    if stills: jobs = [(f'{k:03d}', x.split(':')[0], int(x.split(':')[1])) for k, x in enumerate(stills.split(','))]; outp = lambda j: f"{opt('--out', SHM + '/gstills')}/{j[0]}.jpg"
    else: only = (opt('--only') or ','.join(PASSES)).split(','); jobs = [(f'{p}/{i:04d}', p, i) for p in only for i in range(PASSES[p])]; outp = lambda j: f'{SHM}/game/{j[0]}.jpg'
    page, call = 'game.html', lambda pg, j: pg.evaluate('([p,i,q]) => gframe(p,i,q)', [j[1], j[2], 0.94])
else:
    NF = int(round(D * FPS))
    if stills: jobs = [(f'{k:03d}', float(x)) for k, x in enumerate(stills.split(','))]; outp = lambda j: f"{opt('--out', SHM + '/stills')}/{j[0]}.jpg"
    else: a, bb = (int(x) for x in opt('--range', f'0,{NF}').split(',')); jobs = [(f'{i:05d}', i / FPS) for i in range(a, bb)]; outp = lambda j: f'{SHM}/out/{j[0]}.jpg'
    page, call = 'page.html', lambda pg, j: pg.evaluate('([t,q]) => frame(t,q)', [j[1], 0.93])
for j in jobs: os.makedirs(os.path.dirname(outp(j)), exist_ok=True)
async def main():
    done = {j[0] for j in jobs if os.path.exists(outp(j))} if '--resume' in A else set(); chips = {}
    async def work(br, k):
        mine = [j for j in jobs if j[0] not in done][k::NWK]
        if not mine: return
        pg = await br.new_page(viewport={'width': 400, 'height': 300})
        pg.on('console', lambda m: print('console:', m.text[:300]) if m.type == 'error' else None); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(f'http://127.0.0.1:{PORT}/{page}' + (('#lax' + (opt('--hash') or '')) if '--lax' in A else '')); await asyncio.wait_for(pg.evaluate('boot()'), 240)
        for n, j in enumerate(mine):
            d = await asyncio.wait_for(call(pg, j), 180)
            open(outp(j), 'wb').write(base64.b64decode(d.split(',', 1)[1])); done.add(j[0])
            if MODE == 'game' and j[1] == 'drop' and not stills: chips[j[2]] = await pg.evaluate('chips()')
            if k == 0 and n % 50 == 0: print(f'  worker0 {n}/{len(mine)}', flush=True)
        await pg.close()
    async with async_playwright() as p:
        for attempt in range(30):
            if len(done) == len(jobs): break
            br = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-web-security'])
            try: await asyncio.gather(*[work(br, k) for k in range(NWK)])
            except Exception as e: print(f'  renderer restarted after: {(str(e) or type(e).__name__).splitlines()[0][:160]} ({len(done)}/{len(jobs)})', flush=True)
            try: await br.close()
            except Exception: pass
        assert len(done) == len(jobs), f'only {len(done)} of {len(jobs)} frames rendered'
    if chips:
        old = json.load(open(SHM + '/game/chips.json')) if os.path.exists(SHM + '/game/chips.json') else {}; old.update({str(k): v for k, v in chips.items()}); json.dump(old, open(SHM + '/game/chips.json', 'w'))
asyncio.run(main())
