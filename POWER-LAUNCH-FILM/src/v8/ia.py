#!/usr/bin/env python3
"""v8 archive.org helper. Read-only metadata calls.
  ia.py search "<lucene query>" [rows]   -> identifier | title | year | licenseurl | downloads
  ia.py files <identifier>               -> video files with size, format, resolution (from metadata API) + licence fields"""
import sys, json, urllib.request, urllib.parse
UA = {"User-Agent": "media-research-tool/1.0"}
def get(url): return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
if sys.argv[1] == "search":
    rows = sys.argv[3] if len(sys.argv) > 3 else "15"
    q = urllib.parse.urlencode({"q": sys.argv[2], "fl[]": ["identifier", "title", "year", "licenseurl", "downloads", "mediatype"], "rows": rows, "sort[]": "downloads desc", "output": "json"}, doseq=True)
    for d in get("https://archive.org/advancedsearch.php?" + q)["response"]["docs"]:
        print(f"{d['identifier']} | {str(d.get('title'))[:70]} | {d.get('year', '')} | {d.get('licenseurl', '')} | {d.get('downloads', '')} | {d.get('mediatype')}")
else:
    m = get("https://archive.org/metadata/" + sys.argv[2]); md = m.get("metadata", {})
    print("TITLE:", md.get("title"), "| DATE:", md.get("date") or md.get("year"), "| LICENSE:", md.get("licenseurl"), "| RIGHTS:", str(md.get("rights", ""))[:120], "| COLL:", md.get("collection"))
    for f in m.get("files", []):
        n = f["name"]
        if n.lower().endswith((".mp4", ".mpeg", ".mpg", ".ogv", ".avi", ".mov", ".mkv", ".m4v", ".webm")):
            print(f"  {int(f.get('size', 0)) / 1e6:8.1f} MB | {f.get('format')} | {f.get('width', '?')}x{f.get('height', '?')} | {f.get('length', '')} | {n}")
