#!/usr/bin/env python3
"""v4 founder/rocket media research on Wikimedia Commons (direct files only). Usage: commons_v4.py search "<query>" [video] -> prints candidates with licence."""
import sys, json, time, urllib.request, urllib.parse, urllib.error
UA = {"User-Agent": "POWERLaunchFilmResearch/1.0 (private client film production; contact via studio) python-urllib"}
def api(**p):
    p.update(format="json"); u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(p)
    for k in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(5 * (k + 1))
    raise SystemExit("rate limited")
def search(q, video=False, n=8):
    sr = q + (" filetype:video" if video else " filetype:bitmap")
    r = api(action="query", generator="search", gsrsearch=sr, gsrnamespace=6, gsrlimit=n, prop="imageinfo", iiprop="url|size|mime|extmetadata|mediatype", iiextmetadatafilter="LicenseShortName|Artist|DateTimeOriginal")
    out = []
    for pg in sorted(r.get("query", {}).get("pages", {}).values(), key=lambda x: x.get("index", 0)):
        ii = pg["imageinfo"][0]; md = ii.get("extmetadata", {})
        out.append(dict(title=pg["title"], url=ii["url"], w=ii.get("width"), h=ii.get("height"), mime=ii["mime"], dur=ii.get("duration"), size=ii.get("size"),
                        lic=md.get("LicenseShortName", {}).get("value", "?"), artist=md.get("Artist", {}).get("value", "?")[:80], date=md.get("DateTimeOriginal", {}).get("value", "?")[:20]))
    return out
if __name__ == "__main__":
    for x in search(sys.argv[2], len(sys.argv) > 3):
        print(f"{x['lic'][:14]:14} {x['w']}x{x['h']} {x['mime'][:10]} {x['dur'] or ''} {x['size']//1024}KB | {x['title'][5:90]} | {x['date']}")
