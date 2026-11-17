import asyncio, glob, sys
from playwright.async_api import async_playwright
CH = (glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell'))[0]
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CH, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await br.new_page(viewport={'width': 1920, 'height': 1080})
        await pg.goto('https://powerstudios.online', wait_until='networkidle', timeout=60000)
        await pg.wait_for_timeout(2500); await pg.screenshot(path='/dev/shm/six/web/p0.png')
        txt = await pg.evaluate("() => document.body.innerText.slice(0, 3000)")
        print(txt)
        html = await pg.evaluate("() => [...document.querySelectorAll('button, a, [role=button]')].map(e => e.tagName + '|' + (e.innerText||'').trim().slice(0,40) + '|' + e.className.toString().slice(0,60)).slice(0,80).join('\\n')")
        print('----'); print(html)
        await br.close()
asyncio.run(main())
