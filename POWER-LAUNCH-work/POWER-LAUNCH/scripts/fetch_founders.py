"""Fetch the 4 founder stills from Wikimedia Commons (standard 960px thumbnails), very politely.
If Commons rate-limits this machine, download them yourself from the page URLs in SOURCES.json
and drop them into assets/founders/ with these exact names, then run: npm run photos"""
import json, urllib.request, time, os, urllib.parse
recs = {r['title']: r for r in json.load(open('production/licensing/documents/commons_founders_raw.json'))}
pick = {
 'jobs_1984.jpg': 'File:Steve Jobs and Macintosh computer, January 1984, by Bernard Gotfryd -cropped.jpg',
 'gates_1977.png': 'File:Bill Gates mugshot.png',
 'zuckerberg_2005.jpg': 'File:MarkZuckerberg.jpg',
 'musk_2006.jpg': 'File:Elon Musk at MSC 2006.jpg',
}
def thumb(r, w=960):
    u = r['url'].split('/commons/')[1]  # e/e0/Name.jpg
    name = u.split('/')[-1]
    if r['w'] <= w: return r['url']
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{u}/{w}px-{name}"
src = {fn: {**{k: recs[t][k] for k in ('title','page','url','license','license_url','artist','credit','date','desc')}, 'download_url': thumb(recs[t])} for fn, t in pick.items()}
json.dump(src, open('assets/founders/SOURCES.json', 'w'), indent=1)
for attempt in range(10):
    todo = [fn for fn in pick if not (os.path.exists('assets/founders/' + fn) and os.path.getsize('assets/founders/' + fn) > 5000)]
    if not todo: print('all founders downloaded'); break
    for fn in todo:
        try:
            data = urllib.request.urlopen(urllib.request.Request(src[fn]['download_url'], headers={'User-Agent': 'PowerLaunchFilmBuild/1.0 (private, low-volume)'}), timeout=60).read()
            open('assets/founders/' + fn, 'wb').write(data); print('ok', fn, len(data), flush=True)
        except Exception as e:
            print(time.strftime('%H:%M'), 'blocked', fn, str(e)[:40], flush=True); break
        time.sleep(30)
    else:
        continue
    time.sleep(600)
