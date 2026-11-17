# Renders the procedural Three.js objects (src/three/objects.html) to assets/3d/<name>.png via Playwright Chromium (SwiftShader)
import asyncio, base64, glob, os, json, sys, functools, http.server, socketserver, threading
from playwright.async_api import async_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT=ROOT+'/assets/3d'; os.makedirs(OUT,exist_ok=True)
CHROME=(glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell')+glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=socketserver.TCPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT+'/src/three')); threading.Thread(target=srv.serve_forever,daemon=True).start()
W='#ffffff'; K='#000000'
JOBS=[('ribbons',W),('ribbons',K),('murmur',W),('dna',W),('torus',K),('ring',W),('parts',W),('globe',K),('heart',W),('sphere',W),('knot',W),('galaxy',K),('lattice',W),('burst',W),('tree',W),('ico',K),('stairs',W),('crt','#ece9e4')]
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await br.new_page(viewport={'width':1600,'height':1000}); pg.on('pageerror',lambda e:print('ERR',e))
        await pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/objects.html'); await pg.wait_for_function('window.ready===true')
        meta={}
        for n,bg in JOBS:
            if len(sys.argv)>1 and n not in sys.argv[1:]: continue
            r=await pg.evaluate('([n,b])=>render(n,b)',[n,bg]); f=f"{n}_{'k' if bg==K else 'w'}.png"
            open(OUT+'/'+f,'wb').write(base64.b64decode(r['url'].split(',',1)[1])); meta[f]=r['scr']; print(f,flush=True)
        json.dump(meta,open(OUT+'/meta.json','w'))
        await br.close()
asyncio.run(main())
