"""Tiny, polite Wikimedia Commons API helper (rate-limited, descriptive UA).
Usage:
  python3 -I scripts/commons.py search "<query>" [video]
  python3 -I scripts/commons.py info "File:Title.jpg" ["File:Other.jpg" ...]
"""
import json, sys, time, urllib.parse, urllib.request, re

API = "https://commons.wikimedia.org/w/api.php"
UA = "PowerLaunchFilmBuild/1.0 (private, low-volume; respects rate limits)"


def get(params):
    params = {**params, "format": "json"}
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read().decode()
            return json.loads(body)
        except Exception as e:  # rate limited → back off
            time.sleep(10 * (attempt + 1))
    raise SystemExit("Commons API unavailable (rate limited)")


def strip(html):
    return re.sub(r"<[^>]+>", "", html or "").strip()


def search(q, video=False):
    srs = q + (" filetype:video" if video else " filetype:bitmap")
    d = get({"action": "query", "list": "search", "srsearch": srs, "srnamespace": 6, "srlimit": 25})
    for x in d["query"]["search"]:
        print(x["title"])


def info(titles):
    d = get({"action": "query", "titles": "|".join(titles), "prop": "imageinfo",
             "iiprop": "url|size|extmetadata|mime|mediatype", "iiurlwidth": 1600})
    out = []
    for p in d["query"]["pages"].values():
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata", {})
        rec = {
            "title": p.get("title"), "url": ii.get("url"), "thumb": ii.get("thumburl"),
            "w": ii.get("width"), "h": ii.get("height"), "mime": ii.get("mime"),
            "duration": ii.get("duration"),
            "page": ii.get("descriptionurl"),
            "license": strip(m.get("LicenseShortName", {}).get("value")),
            "license_url": strip(m.get("LicenseUrl", {}).get("value")),
            "artist": strip(m.get("Artist", {}).get("value")),
            "credit": strip(m.get("Credit", {}).get("value"))[:200],
            "date": strip(m.get("DateTimeOriginal", {}).get("value")),
            "desc": strip(m.get("ImageDescription", {}).get("value"))[:300],
            "attribution_required": strip(m.get("AttributionRequired", {}).get("value")),
            "restrictions": strip(m.get("Restrictions", {}).get("value")),
        }
        out.append(rec)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    if sys.argv[1] == "search":
        search(sys.argv[2], len(sys.argv) > 3)
    else:
        info(sys.argv[2:])
