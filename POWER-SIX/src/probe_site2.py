import asyncio, glob, sys, json
from playwright.async_api import async_playwright
CH = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell'))[0]
VW = sys.argv[1] if len(sys.argv) > 1 else 'h'
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CH, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(**({'viewport': {'width': 1920, 'height': 1080}} if VW == 'h' else {'viewport': {'width': 432, 'height': 768}, 'device_scale_factor': 2.5, 'is_mobile': True, 'has_touch': True}))
        pg = await ctx.new_page()
        await pg.goto('https://powerstudios.online', wait_until='networkidle', timeout=60000); await pg.wait_for_timeout(1500)
        await pg.get_by_text('Skip intro').first.click(); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'/dev/shm/six/web/{VW}_hero.png')
        el = pg.get_by_text('Three levels', exact=False).first
        await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => window.scrollBy(0, -80)"); await pg.wait_for_timeout(800)
        await pg.screenshot(path=f'/dev/shm/six/web/{VW}_levels.png')
        info = await pg.evaluate("""() => { const h = [...document.querySelectorAll('*')].find(e => e.children.length===0 && /Three levels/.test(e.textContent)); let s = h; for (let i=0;i<6 && s.parentElement;i++) s = s.parentElement;
          const r = s.getBoundingClientRect(); const items = [...s.querySelectorAll('button, input, [role=slider], [class*=divider], [class*=handle], [class*=slider]')].map(e => { const b = e.getBoundingClientRect(); return [e.tagName, (e.innerText||'').trim().slice(0,20), e.className.toString().slice(0,50), Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; });
          return {sec: [r.x, r.y, r.width, r.height], items, sy: window.scrollY}; }""")
        print(json.dumps(info, indent=0))
        el = pg.get_by_text('Services', exact=True).first
        await br.close()
asyncio.run(main())
