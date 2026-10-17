# dump the comp's window.__events() to events.json (the score reads it, so a retimed beat takes its sound with it)
import asyncio, json, pathlib
from playwright.async_api import async_playwright
here = pathlib.Path(__file__).resolve().parent
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        await pg.goto((here / "comp.html").as_uri()); await pg.evaluate("window.__ready")
        ev = await pg.evaluate("window.__events()"); await b.close()
    (here / "events.json").write_text(json.dumps(ev, indent=1)); print(len(ev["events"]), "events")
asyncio.run(main())
