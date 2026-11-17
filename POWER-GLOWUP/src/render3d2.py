# v2 CGI: renders animated sequences of src/three/objects2.html to assets/3d2/<name>_<bg>/NN.png (and the computer + screen mask per format)
# usage: render3d2.py [objects|crt] [names...]
import asyncio, base64, glob, os, sys, time, functools, http.server, socketserver, threading
from playwright.async_api import async_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT=ROOT+'/assets/3d2'; os.makedirs(OUT,exist_ok=True)
CHROME=(glob.glob('/opt/pw-browsers/chromium_headless_shell-*/*/chrome-headless-shell')+glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome'))[0]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
class TS(socketserver.ThreadingMixIn, socketserver.TCPServer): allow_reuse_address=True; daemon_threads=True
srv=TS(('127.0.0.1',0),functools.partial(Q,directory=ROOT+'/src/three')); threading.Thread(target=srv.serve_forever,daemon=True).start()
W,K='w','k'
OBJ=[('ribbons',W),('ribbons',K),('chrome_sculpt',W),('murmur',W),('dna',W),('glass_dna',W),('torus',K),('torus',W),('ring',W),('parts',W),('exploded',W),('swarm',W),('swarm',K),('wire_head',W),('jelly',K),('glass_dna',K),
     ('discs',W),('blob',W),('orbits',W),('orbits',K),('globe',K),('heart',W),('sphere',W),('knot',W),('spring',W),('prisms',W),('galaxy',K),('lattice',W),('burst',W),('tree',W),('ico',K)]
NF=16
mode=sys.argv[1] if len(sys.argv)>1 else 'objects'; only=sys.argv[2:]
async def run(jobs, worker):
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path=CHROME,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await br.new_page(); pg.on('pageerror',lambda e:print('ERR',e,flush=True))
        await pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/objects2.html'); await pg.wait_for_function('window.ready===true')
        for (name,bg,w,h,nf,mask,tag) in jobs:
            d=f'{OUT}/{tag}'; os.makedirs(d,exist_ok=True)
            if len(glob.glob(d+'/*.png'))>=nf: continue
            t0=time.time(); await pg.evaluate('([n,b,w,h,m])=>prep(n,b,w,h,m)',[name,bg,w,h,mask])
            for i in range(nf):
                u=await pg.evaluate('(p)=>frame(p)',i/nf); open(f'{d}/{i:02d}.png','wb').write(base64.b64decode(u.split(',',1)[1]))
            print(worker,tag,round(time.time()-t0,1),'s',flush=True)
        await br.close()
async def main():
    if mode=='crt':
        jobs=[('crt','w',1920,1080,66,False,'crt_h'),('crt','w',1920,1080,66,True,'crtmask_h'),('crt','w',1080,1920,66,False,'crt_v'),('crt','w',1080,1920,66,True,'crtmask_v')]
    else:
        jobs=[(n,b,1280,800,NF,False,f'{n}_{b}') for n,b in OBJ if not only or n in only]
    k=3; await asyncio.gather(*[run(jobs[i::k],i) for i in range(k)])
asyncio.run(main())
