#!/usr/bin/env python3
"""Screen-capture of POWER's live site (https://powerstudios.online) for the v2 ending: skip the folder intro, go to the
BEFORE / AFTER section "Same moment. Three levels.", click Medium then Complex, then drag the compare divider partway.
Frame-by-frame screenshots (one per film frame) -> assets/web/<h|v>/NNN.jpg + cursor.json (cursor drawn by the film).
usage: capture_site.py h|v      (h = 1920x1080 desktop, v = 432x768 @2.5x = 1080x1920 mobile)"""
import asyncio, glob, json, os, sys
from playwright.async_api import async_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CH = glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell')[0]
VW = sys.argv[1]; OUT = f'{R}/assets/web/{VW}'; os.makedirs(OUT, exist_ok=True)
def ease(u): u = max(0, min(1, u)); return u * u * (3 - 2 * u)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CH, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(**({'viewport': {'width': 1920, 'height': 1080}} if VW == 'h' else {'viewport': {'width': 432, 'height': 768}, 'device_scale_factor': 2.5}))
        pg = await ctx.new_page()
        await pg.goto('https://powerstudios.online', wait_until='networkidle', timeout=90000); await pg.wait_for_timeout(1500)
        await pg.get_by_text('Skip intro').first.click(); await pg.wait_for_timeout(1500)
        await pg.get_by_text('Three levels', exact=False).first.scroll_into_view_if_needed(); await pg.wait_for_timeout(1000)
        top = await pg.evaluate("() => { const h=[...document.querySelectorAll('h1,h2,h3')].find(e=>/Same moment/.test(e.textContent)); return h.getBoundingClientRect().top; }")
        await pg.evaluate(f"() => window.scrollBy(0, {top - (95 if VW == 'h' else 70)})"); await pg.wait_for_timeout(1500)
        box = await pg.evaluate("""() => { const f = (re) => { const b = [...document.querySelectorAll('button')].find(e => re.test(e.innerText)); const r = b.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; };
            const d = [...document.querySelectorAll('div')].find(e => /top-1\\/2/.test(e.className) && /h-14/.test(e.className)); const r = d.getBoundingClientRect();
            const c = d.parentElement.getBoundingClientRect();
            return { light: f(/Light/), medium: f(/Medium/), complex: f(/Complex/), handle: [r.x + r.width/2, r.y + r.height/2], cmp: [c.x, c.y, c.width, c.height], vw: innerWidth, vh: innerHeight }; }""")
        print(json.dumps(box))
        hx, hy = box['handle']; hy = min(hy, box['vh'] * .82); cw = box['cmp'][2]
        L, M, C = box['light'], box['medium'], box['complex']
        # cursor path keyframes: (frame, x, y, action)
        K = [(0, L[0] + 60, L[1] + 70), (8, L[0] + 60, L[1] + 70), (20, M[0], M[1]), (36, C[0], C[1]), (56, hx, hy), (86, hx - cw * .24, hy), (104, hx - cw * .24, hy + 6)]
        def pos(f):
            for (f0, x0, y0), (f1, x1, y1) in zip(K, K[1:]):
                if f <= f1: u = ease((f - f0) / max(1, f1 - f0)); return x0 + (x1 - x0) * u, y0 + (y1 - y0) * u
            return K[-1][1], K[-1][2]
        cur = []; down = False
        for f in range(105):
            x, y = pos(f); await pg.mouse.move(x, y)
            if f in (20, 36): await pg.mouse.down(); await pg.mouse.up()
            if f == 56: await pg.mouse.down(); down = True
            if f == 86: await pg.mouse.up(); down = False
            await pg.wait_for_timeout(30)
            await pg.screenshot(path=f'{OUT}/{f:03d}.jpg', type='jpeg', quality=88)
            cur.append([round(x, 1), round(y, 1), 1 if f in (20, 36) or down else 0])
        json.dump({'cursor': cur, 'clicks': [20, 36], 'drag': [56, 86], 'box': box}, open(f'{OUT}/cursor.json', 'w'))
        await br.close()
asyncio.run(main())
