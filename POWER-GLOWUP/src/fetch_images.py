# Downloads public-domain images (NASA image library, Art Institute of Chicago open access) and logs them.
# Output: assets/img/<src>_<id>.jpg and production/IMAGE-SOURCES.csv
import json, subprocess, os, time, csv, urllib.parse
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=ROOT+'/assets/img'; os.makedirs(OUT,exist_ok=True)
UA='Mozilla/5.0 (POWER film research)'
def get(u,dst=None):
    a=['curl','-sS','-L','--max-time','40','-A',UA,u]+(['-o',dst] if dst else [])
    r=subprocess.run(a,capture_output=True); return r.stdout
log=[]; seen=set()
csvp=ROOT+'/production/IMAGE-SOURCES.csv'
if os.path.exists(csvp):
    for r in csv.DictReader(open(csvp)): log.append(r); seen.add(r['file'])
NASA={'moon':4,'lunar eclipse':6,'galaxy':4,'nebula':3,'black hole':2,'earth from space':3,'lunar module':3,'deep space network antenna':3,
 'jet engine':3,'wind tunnel model':3,'rocket engine test':2,'saturn rings':2,'aurora':2,'hurricane from space':2,'sun solar flare':2,'mars surface':2,'antarctica ice':2,'spacesuit glove':2,'robotic arm':2,'turbine blade':2,'lightning':2, 'crystal growth':2,'apollo hardware':2}
AIC={'anatomy':3,'skeleton':3,'shell':3,'botanical':4,'flower study':3,'architectural drawing':4,'machine':3,'astronomy':3,'eye':2,'insect':3,'butterfly':2,'bird':2,'fish':2,'helmet':3,'armor':2,'clock':3,'vase':2,'skull':2,'mask':2,'diagram':3,'spiral':2,'wave':2,'moon':2,'map':2,'geometric':2,'camera':2,'plant photograph':3,'x-ray':2,'mechanical drawing':3,'sculpture bronze':2}

# v2: more striking hardware, space, instruments and prints
NASA2={'space shuttle':3,'saturn v':3,'rocket launch':3,'spacesuit':3,'space telescope mirror':3,'hubble nebula':6,'webb telescope':4,'jupiter':3,'mars rover':3,'lunar roving vehicle':2,
 'satellite':4,'earth at night':3,'planet':3,'comet':2,'orion capsule':3,'solar array':2,'engine nozzle':3,'astronaut helmet':2,'command module':3,'x-15':2,'mirror segment':3,'crater':3,
 'supernova':3,'star cluster':3,'milky way':2,'spiral galaxy':4,'blue marble':2,'moon surface':3,'heat shield':2,'parachute test':2,'rover wheel':2,'antenna':3,'cloud vortex':2,'sand dunes mars':2,'iceberg':2,'volcano from space':2}
AIC2={'scientific instrument':4,'astrolabe':3,'microscope':2,'anatomical':4,'botanical illustration':4,'fossil':3,'mineral':2,'glass vessel':3,'teapot':3,'chair':3,'metalwork':3,'sword':3,'netsuke':3,'bronze vessel':3,
 'jewelry':3,'lamp':2,'Blossfeldt':4,'photogram':3,'insect print':3,'flower print':3,'bird print':3,'elevation drawing':3,'section drawing':3,'ornament design':3,'kimono':2,'feather':2,'stone tool':2,'mirror':2,'compass':2,'globe':2,'shell print':2,'nautilus':2,'crystal':2,'coral':2,'skeleton print':2,'eye study':2,'hand study':2,'machine drawing':3,'bridge drawing':2,'helmet':2,'automaton':2}
def nasa(q,n):
    d=json.loads(get('https://images-api.nasa.gov/search?media_type=image&q='+urllib.parse.quote(q)))
    k=0
    for it in d['collection']['items']:
        if k>=n: break
        nid=it['data'][0]['nasa_id']; f='nasa_'+''.join(c if c.isalnum() or c in '-_' else '_' for c in nid)+'.jpg'
        if f in seen: continue
        href=it['links'][0]['href'] if it.get('links') else None
        if not href: continue
        url=href.replace('~thumb','~medium')
        get(url,OUT+'/'+f)
        if os.path.getsize(OUT+'/'+f)<20000: os.remove(OUT+'/'+f); continue
        seen.add(f); k+=1
        log.append({'file':f,'source':'NASA Image and Video Library','title':it['data'][0]['title'][:120],'url':'https://images.nasa.gov/details/'+nid,'image_url':url,'licence':'Public domain (NASA media usage guidelines; no endorsement implied)','query':q})
        time.sleep(0.3)
def aic(q,n):
    d=json.loads(get('https://api.artic.edu/api/v1/artworks/search?limit=30&fields=id,title,image_id,is_public_domain,artist_title,date_display&q='+urllib.parse.quote(q)))
    k=0
    for it in d['data']:
        if k>=n: break
        if not it.get('is_public_domain') or not it.get('image_id'): continue
        f=f"aic_{it['id']}.jpg"
        if f in seen: continue
        url=f"https://www.artic.edu/iiif/2/{it['image_id']}/full/1200,/0/default.jpg"
        get(url,OUT+'/'+f)
        if not os.path.exists(OUT+'/'+f) or os.path.getsize(OUT+'/'+f)<20000:
            if os.path.exists(OUT+'/'+f): os.remove(OUT+'/'+f)
            continue
        seen.add(f); k+=1
        log.append({'file':f,'source':'Art Institute of Chicago (open access)','title':(it['title'] or '')[:100]+' / '+str(it.get('artist_title'))+' / '+str(it.get('date_display')),'url':f"https://www.artic.edu/artworks/{it['id']}",'image_url':url,'licence':'CC0 (is_public_domain=true, AIC open access)','query':q})
        time.sleep(0.4)
import sys
if len(sys.argv)>1 and sys.argv[1]=='v2':
    NASA=NASA2; AIC=AIC2
for q,n in NASA.items():
    try: nasa(q,n)
    except Exception as e: print('nasa fail',q,e)
for q,n in AIC.items():
    try: aic(q,n)
    except Exception as e: print('aic fail',q,e)
w=csv.DictWriter(open(csvp,'w'),fieldnames=['file','source','title','url','image_url','licence','query']); w.writeheader(); w.writerows(log)
print('images',len(log))
