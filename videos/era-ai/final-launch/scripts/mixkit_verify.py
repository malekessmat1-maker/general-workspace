# Verify every Mixkit clip this film uses: fetch the clip's OWN page, confirm the page is that clip (its media id appears)
# and read the licence label ("Mixkit Stock Video Free License" vs "Restricted"). Adapted from ../remarkable/scripts/mixkit_verify.py
# (page URLs come from the scraped indexes instead of category pages). Writes _src/mixkit_index/verified.json.
import json, re, subprocess, sys, html, glob, os, time
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pages = {}
for f in glob.glob(os.path.join(ROOT, "..", "*", "_src", "mixkit_index", "*.json")):
    try: d = json.load(open(f))
    except Exception: continue
    for k, v in (d.items() if isinstance(d, dict) else []):
        if isinstance(v, dict) and v.get("page"): pages.setdefault(str(k), v["page"])
ids = sys.argv[1:]; out = {}
for i in ids:
    p = pages.get(i)
    if not p: print(i, "NO PAGE"); continue
    s = subprocess.run(["curl", "-sS", "-A", UA, p], capture_output=True, text=True).stdout
    t = re.search(r"<title>(.*?)</title>", s, re.S); title = html.unescape(t.group(1)).split("|")[0].strip() if t else ""
    free = "Mixkit Stock Video Free License" in s or "license/#videoFree" in s
    restricted = "Restricted License" in s and "license/#videoFree" not in s
    out[i] = dict(id=i, page=p, title=title, free_license=free, restricted=restricted, own_media_on_page=(f"/videos/{i}/" in s or f"-{i}/" in p))
    print(i, "FREE" if free else "??", "RESTRICTED" if restricted else "", title[:70]); time.sleep(1.0)
fn = os.path.join(ROOT, "_src/mixkit_index/verified.json"); json.dump(out, open(fn, "w"), indent=1); print("wrote", fn)
