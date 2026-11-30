#!/usr/bin/env python3
"""2D textures for the Blender shots, drawn with the film's own fonts in Chromium (canvas, transparent PNG) -> WORK/tex/:
  slab/NNNN.png  the prompt typed on the glass slab, one texture per film frame 0..59 (2048x320; the caret blinks, the text types like v1)
  tile_<k>.png   the 7 tool tiles of the 7/7 moment (512x512 label + icon line)"""
import asyncio, base64, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import *
from playwright.async_api import async_playwright
OUT = WORK + '/tex'; os.makedirs(OUT + '/slab', exist_ok=True)
F1 = WORK1 + '/fonts'
PAGE = f"""<!doctype html><html><head><style>
@font-face{{font-family:Brico;src:url(file://{F1}/bricolage.woff2)}}
@font-face{{font-family:Inter;src:url(file://{F1}/inter.woff2)}}
@font-face{{font-family:Mono;src:url(file://{F1}/jetbrains-mono.woff2)}}</style></head><body><canvas id=c></canvas></body></html>"""
JS = r"""
async ([kind, arg]) => {
  for (const f of ['500 40px Inter', '800 40px Brico', '700 40px Mono']) await document.fonts.load(f, 'abc');
  const c = document.getElementById('c'), g = c.getContext('2d');
  if (kind === 'slab') {
    const t = arg, S = "make something they can't scroll past", typed = Math.floor(Math.max(0, Math.min(1, (t - .3) / 1.15)) * S.length);
    c.width = 2048; c.height = 320; g.clearRect(0, 0, 2048, 320);
    g.font = '500 86px Inter'; g.fillStyle = '#F6F1EC'; g.textBaseline = 'middle'; const s = S.slice(0, typed); g.fillText(s, 70, 166);
    const m = g.measureText(s).width; if (Math.floor(t * 2.2) % 2 === 0 || (typed > 0 && typed < S.length)) { g.fillStyle = '#FF5A1F'; g.fillRect(70 + m + 10, 108, 8, 116); }
    if (typed === 0) { g.fillStyle = 'rgba(246,241,236,.28)'; g.fillText('Describe anything…', 70, 166); }
  } else {
    const [name, k] = arg; c.width = 512; c.height = 512; g.clearRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 10; g.beginPath(); g.roundRect(26, 26, 460, 460, 60); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 46px Mono'; g.textAlign = 'center'; g.fillText(`0${k + 1}/07`, 256, 130);
    let sz = 92; g.font = `800 ${sz}px Brico`; const words = name.split(' ');
    words.forEach((w, i) => { let s2 = sz; g.font = `800 ${s2}px Brico`; while (g.measureText(w).width > 420) { s2 -= 4; g.font = `800 ${s2}px Brico`; } g.fillText(w, 256, 300 + i * 100 - (words.length - 1) * 50); });
  }
  return c.toDataURL('image/png');
}"""
TOOLS = ['AI IMAGE', 'AI VIDEO', 'AI EDIT', 'VOICE CLONE', 'DUBBING', 'CLIPPING', 'EVERY TOOL']
async def main():
    open(OUT + '/tex.html', 'w').write(PAGE)
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--allow-file-access-from-files']); pg = await br.new_page()
        await pg.goto('file://' + OUT + '/tex.html')
        for f in range(0, 60):
            d = await pg.evaluate(JS, ['slab', f / 30]); open(f'{OUT}/slab/{f:04d}.png', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
        for k, n in enumerate(TOOLS):
            d = await pg.evaluate(JS, ['tile', [n, k]]); open(f'{OUT}/tile_{k}.png', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
        await br.close()
    print('textures ->', OUT)
asyncio.run(main())
