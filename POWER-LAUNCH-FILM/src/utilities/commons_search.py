#!/usr/bin/env python3
"""Search Wikimedia Commons and print per-file licence metadata (extmetadata). Polite: sleeps + honours Retry-After."""
import sys, json, time, re, urllib.request, urllib.parse
UA = "POWER-launch-film-research/1.0 (private, contact via client)"
def get(params):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    for i in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            ra = int(e.headers.get("Retry-After", "20") or 20); print("  429/err, wait", ra, file=sys.stderr); time.sleep(ra + 2)
    return {}
def clean(s): return re.sub("<[^>]+>", "", s or "").strip()[:70]
mode = sys.argv[1]
for q in sys.argv[2:]:
    if mode == "search":
        p = {"action": "query", "format": "json", "generator": "search", "gsrsearch": q, "gsrnamespace": 6, "gsrlimit": 8}
    else:
        p = {"action": "query", "format": "json", "titles": q}
    p.update({"prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiextmetadatafilter": "LicenseShortName|Artist|DateTimeOriginal|Credit|UsageTerms|Restrictions"})
    d = get(p); print("==", q)
    for pg in d.get("query", {}).get("pages", {}).values():
        if "imageinfo" not in pg: print("  missing", pg.get("title")); continue
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {}); g = lambda k: clean(m.get(k, {}).get("value", ""))
        print(f"  {pg['title'][:80]} | {ii['width']}x{ii['height']} | {g('LicenseShortName')} | {g('Artist')} | {g('DateTimeOriginal')} | {g('Restrictions')} | {ii['url']}")
    time.sleep(3)
