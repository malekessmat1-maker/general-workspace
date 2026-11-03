#!/usr/bin/env python3
"""v4: fetch founder/early-tech photos from Wikimedia Commons as standard-size thumbnails (1920 px; Wikimedia asks bulk clients to use
thumbnail sizes) + licence metadata -> assets/founders/img/, assets/founders/commons-sources.json. Private film, client-approved use."""
import json, time, os, sys, urllib.request, urllib.parse, urllib.error
UA = {"User-Agent": "POWERLaunchFilm/1.0 (https://power-studio.vercel.app; private film research) python-urllib"}
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = os.path.join(ROOT, "assets/founders/img"); os.makedirs(OUT, exist_ok=True)
FILES = {  # slug: Commons title
 "jobs-iphone-2007-a": "Steve Jobs (352583119).jpg", "jobs-iphone-2007-b": "Steve Jobs (352583094).jpg", "jobs-keynote-2008": "Steve Jobs! (2196197885).jpg",
 "jobs-leopard-2008": "Steve Jobs talks about Leopard (2196994134).jpg", "apple-garage": "Apple Garage.jpg", "apple-1-2019": "2019-08-04 Apple I computer 2.jpg",
 "jobs-gates-2007": "Steve Jobs and Bill Gates (522695099).jpg", "gates-2014": "Bill Gates July 2014.jpg", "gates-1998": "Bill Gates - United States v. Microsoft.jpg",
 "zuck-f8-2008-a": "Mark Zuckerberg f8 Keynote (2697077416).jpg", "zuck-f8-2008-b": "Mark Zuckerberg f8 Keynote (2696181147).jpg", "zuck-2005": "MarkZuckerberg.jpg",
 "bezos-2005": "Jeff Bezos 2005.jpg", "bezos-robotcoop-2005": "Jeff Bezos visits the Robot Co-op in 2005.jpg",
 "musk-raes-2008": "Elon Musk, SpaceX @ RAeS (1) (2636962239).png", "musk-2019": "Elon Musk 2019.jpg", "musk-press": "Elon Musk at a Press Conference.jpg",
 "google-first-server": "Googles First Server.jpg", "windows-1-1986": "Microsoft Windows 1.0.png",
}
def api(**p):
    p.update(format="json"); u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(p)
    for k in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 * (k + 1))
    raise SystemExit("rate limited (api)")
def get(url, path):
    for k in range(8):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read(); open(path, "wb").write(b); return len(b)
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(15 * (k + 1))
    return 0
r = api(action="query", titles="|".join("File:" + t for t in FILES.values()), prop="imageinfo", iiprop="url|size|mime|extmetadata", iiurlwidth=1920,
        iiextmetadatafilter="LicenseShortName|Artist|DateTimeOriginal|ImageDescription")
pages = {p["title"][5:]: p for p in r["query"]["pages"].values()}
norm = {n["to"][5:]: n["from"][5:] for n in r["query"].get("normalized", [])}
src = {}
for slug, title in FILES.items():
    pg = pages.get(title) or next((pages[k] for k, v in norm.items() if v == "File:" + title or v == title), None)
    if not pg or "imageinfo" not in pg: print("MISSING", title); continue
    ii = pg["imageinfo"][0]; md = ii.get("extmetadata", {}); url = ii.get("thumburl") or ii["url"]
    ext = ".png" if url.lower().endswith(".png") else ".jpg"; path = os.path.join(OUT, slug + ext)
    if not os.path.exists(path): n = get(url, path); time.sleep(4)
    else: n = os.path.getsize(path)
    src[slug] = dict(file=os.path.relpath(path, ROOT), commons="https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(pg["title"][5:].replace(" ", "_")),
                     licence=md.get("LicenseShortName", {}).get("value", "?"), artist=md.get("Artist", {}).get("value", "?"), date=md.get("DateTimeOriginal", {}).get("value", "?"),
                     orig=f'{ii["width"]}x{ii["height"]}', fetched=url, bytes=n)
    print(slug, n, src[slug]["licence"], src[slug]["orig"], flush=True)
json.dump(src, open(os.path.join(ROOT, "assets/founders/commons-sources.json"), "w"), indent=1)
